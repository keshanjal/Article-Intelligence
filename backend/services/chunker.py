import asyncio
import re
from typing import Any, Callable, Dict, List

from services.metrics import format_indexed_text

CHUNK_CHAR_THRESHOLD = 11000  # Trigger Map-Reduce above ~2,750 tokens
MAX_CHARS_PER_CHUNK = 7500    # ~1,875 tokens per Map chunk (stays safe under 8k TPM)
MAX_CONCURRENT_MAPS = 1       # Serialize Map calls to avoid TPM bursts
CHUNK_PAUSE_SECONDS = 2.0     # Brief pacing between Map calls when needed
CHAT_MAX_CHARS = 18000        # Keep /api/chat context inside TPM/context budget


def needs_chunking(text: str) -> bool:
    return len(text or "") > CHUNK_CHAR_THRESHOLD


def group_paragraphs_into_chunks(
    paragraphs: List[Dict[str, Any]],
    max_chars: int = MAX_CHARS_PER_CHUNK,
) -> List[List[Dict[str, Any]]]:
    """Group indexed paragraphs along paragraph boundaries while preserving [P#] IDs."""
    chunks: List[List[Dict[str, Any]]] = []
    current_chunk: List[Dict[str, Any]] = []
    current_len = 0

    for para in paragraphs:
        para_len = len(para["text"]) + 10
        if current_chunk and (current_len + para_len) > max_chars:
            chunks.append(current_chunk)
            current_chunk = [para]
            current_len = para_len
        else:
            current_chunk.append(para)
            current_len += para_len

    if current_chunk:
        chunks.append(current_chunk)

    return chunks


async def map_reduce_digest(
    *,
    paragraphs: List[Dict[str, Any]],
    client: Any,
    model: str,
    build_kwargs_fn: Callable[..., dict],
) -> Dict[str, Any]:
    """
    Run paced Map passes over paragraph-bounded chunks and return a compact,
    citation-anchored digest ready for the final Reduce structured-output pass.
    """
    chunks = group_paragraphs_into_chunks(paragraphs)
    semaphore = asyncio.Semaphore(MAX_CONCURRENT_MAPS)

    async def map_single_chunk(chunk_idx: int, chunk_paras: List[Dict[str, Any]]) -> str:
        start_id = chunk_paras[0]["id"]
        end_id = chunk_paras[-1]["id"]
        indexed_slice = format_indexed_text(chunk_paras)

        prompt = (
            f"You are extracting a dense, faithful analytical digest of Section {chunk_idx + 1} "
            f"(paragraphs [P{start_id}] to [P{end_id}]) of a long document.\n"
            "RULES:\n"
            "1. Keep ALL important facts, arguments, counterarguments, numbers, dates, entities, and legal/methodological details.\n"
            "2. Preserve exact paragraph tags like [P12] next to every point.\n"
            "3. Include 2 to 3 EXACT VERBATIM quotes (10-22 words, copied word-for-word in the original language) "
            "marked with their [P#] tag so downstream citation verification passes.\n"
            "4. Never invent information outside this section. Stay concise (under 400 words)."
        )

        async with semaphore:
            if chunk_idx > 0 and CHUNK_PAUSE_SECONDS > 0:
                await asyncio.sleep(CHUNK_PAUSE_SECONDS)

            response = await client.chat.completions.create(
                **build_kwargs_fn(
                    model=model,
                    temperature=0.1,
                    max_completion_tokens=900,
                    messages=[
                        {"role": "system", "content": prompt},
                        {"role": "user", "content": indexed_slice},
                    ],
                )
            )
            content = (response.choices[0].message.content or "").strip()
            return f"### Section {chunk_idx + 1} ([P{start_id}]–[P{end_id}])\n{content}"

    section_digests = await asyncio.gather(
        *(map_single_chunk(i, chunk) for i, chunk in enumerate(chunks))
    )

    return {
        "combined_digest": "\n\n".join(section_digests),
        "chunk_count": len(chunks),
    }


def select_relevant_paragraphs_for_chat(
    paragraphs: List[Dict[str, Any]],
    question: str,
    max_chars: int = CHAT_MAX_CHARS,
) -> List[Dict[str, Any]]:
    """
    For long documents in /api/chat, retrieve the highest-overlap paragraphs plus
    opening/closing context while preserving original [P#] IDs and reading order.
    """
    full_indexed = format_indexed_text(paragraphs)
    if len(full_indexed) <= max_chars:
        return paragraphs

    q_tokens = {
        tok for tok in re.findall(r"[a-zA-Z0-9]{3,}", (question or "").lower())
        if tok not in {"what", "when", "where", "which", "about", "does", "this", "that", "with", "from", "have"}
    }

    scored = []
    for idx, para in enumerate(paragraphs):
        text_lower = para["text"].lower()
        score = sum(text_lower.count(tok) for tok in q_tokens)
        if idx < 2 or idx >= len(paragraphs) - 2:
            score += 1
        scored.append((score, para["id"], para))

    scored.sort(key=lambda x: (-x[0], x[1]))

    selected = []
    total_chars = 0
    for _, _, para in scored:
        plen = len(para["text"]) + 10
        if selected and total_chars + plen > max_chars:
            continue
        selected.append(para)
        total_chars += plen

    selected.sort(key=lambda p: p["id"])
    return selected