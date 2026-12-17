import json
import os
from typing import Optional

from dotenv import load_dotenv
from groq import APIError, AsyncGroq
from pydantic import BaseModel, ValidationError

from services.chunker import (
    map_reduce_digest,
    needs_chunking,
    select_relevant_paragraphs_for_chat,
)
from services.lenses import get_lens_config, normalize_lens, sanitize_lens_data
from services.metrics import (
    compute_text_metrics,
    format_indexed_text,
    index_paragraphs,
    sanitize_phase2_payload,
    verify_citations,
)

load_dotenv()

client = AsyncGroq(api_key=os.getenv("GROQ_API_KEY"))

SUMMARY_MODEL = os.getenv("GROQ_SUMMARY_MODEL", "openai/gpt-oss-20b")
FALLBACK_SUMMARY_MODEL = os.getenv("GROQ_FALLBACK_MODEL", "openai/gpt-oss-120b")
CHAT_MODEL = os.getenv("GROQ_CHAT_MODEL", "openai/gpt-oss-20b")


def _is_gpt_oss_model(model_name: str) -> bool:
    return "gpt-oss" in model_name.lower()


def _build_kwargs(
    *,
    model: str,
    messages: list,
    temperature: float,
    max_completion_tokens: int,
    response_format: Optional[dict] = None,
) -> dict:
    kwargs = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "max_completion_tokens": max_completion_tokens,
    }
    if _is_gpt_oss_model(model):
        kwargs["reasoning_effort"] = "low"
    if response_format is not None:
        kwargs["response_format"] = response_format
    return kwargs


def _repair_misplaced_claims(raw_content: str) -> str:
    """Move top-level `claims` into `audit.claims` when models emit it at the root."""
    try:
        data = json.loads(raw_content)
    except json.JSONDecodeError:
        return raw_content

    if not isinstance(data, dict):
        return raw_content

    top_claims = data.pop("claims", None)
    if top_claims is not None:
        audit = data.get("audit")
        if not isinstance(audit, dict):
            audit = {}
            data["audit"] = audit
        if not audit.get("claims") and isinstance(top_claims, list):
            audit["claims"] = top_claims

    return json.dumps(data, ensure_ascii=False)


class SummarizerService:
    @staticmethod
    async def _request_structured_summary(
        messages: list,
        lens_cfg: dict,
    ) -> BaseModel:
        attempts = [
            (SUMMARY_MODEL, True, 5120),
            (SUMMARY_MODEL, False, 6144),
            (FALLBACK_SUMMARY_MODEL, False, 8192),
        ]

        output_model = lens_cfg["model"]
        last_err: Optional[Exception] = None

        for model_name, strict_mode, max_tokens in attempts:
            try:
                response = await client.chat.completions.create(
                    **_build_kwargs(
                        model=model_name,
                        messages=messages,
                        temperature=0.2,
                        max_completion_tokens=max_tokens,
                        response_format={
                            "type": "json_schema",
                            "json_schema": {
                                "name": lens_cfg["schema_name"],
                                "strict": strict_mode,
                                "schema": lens_cfg["json_schema"],
                            },
                        },
                    )
                )
                raw_content = (response.choices[0].message.content or "").strip()
                if not raw_content:
                    raise ValueError("Model returned empty content.")
                repaired_content = _repair_misplaced_claims(raw_content)
                return output_model.model_validate_json(repaired_content)
            except (APIError, ValidationError, ValueError) as exc:
                status = getattr(exc, "status_code", None)
                print(
                    f"[Summarizer] Attempt failed (lens={lens_cfg['schema_name']}, "
                    f"model={model_name}, strict={strict_mode}, status={status}): {exc}"
                )
                last_err = exc

        raise RuntimeError(f"All structured summary attempts failed: {last_err}")

    @staticmethod
    async def process_summary(
        text: str,
        target_language: str = "English",
        length_format: str = "Short",
        reading_level: str = "General Public",
        lens: str = "quick_brief",
    ) -> str:
        clean_lens = normalize_lens(lens)
        lens_cfg = get_lens_config(clean_lens)

        paragraphs = index_paragraphs(text)
        chunk_meta = {"chunked": False, "chunk_count": 1}

        if needs_chunking(text):
            digest_info = await map_reduce_digest(
                paragraphs=paragraphs,
                client=client,
                model=SUMMARY_MODEL,
                build_kwargs_fn=_build_kwargs,
            )
            prompt_source = (
                "The following is a complete, section-by-section citation-anchored digest of a long document "
                f"({len(paragraphs)} paragraphs across {digest_info['chunk_count']} sections). "
                "Preserve the exact [P#] paragraph numbers and verbatim quotes in your final output:\n\n"
                f"{digest_info['combined_digest']}"
            )
            chunk_meta = {"chunked": True, "chunk_count": digest_info["chunk_count"]}
        else:
            prompt_source = (
                f"Analyze and summarize this indexed source text:\n\n{format_indexed_text(paragraphs)}"
            )

        length_rules = {
            "Short": "Keep the summary concise (1-2 short paragraphs or 4-5 tight bullet points).",
            "Detailed": (
                "Provide a thorough, multi-section Markdown breakdown covering all main arguments and evidence. "
                "Do not start summary with a # document title heading."
            ),
            "Key points": "Format the summary exclusively as crisp, high-signal Markdown bullet points.",
        }
        level_rules = {
            "Elementary": "Use simple everyday language and short sentences easy for a young student to grasp.",
            "General Public": "Use clear, accessible journalistic prose without unnecessary jargon.",
            "Academic": "Use precise analytical terminology suitable for researchers and domain specialists.",
        }

        system_prompt = (
            "You are Article Intelligence, an accurate multilingual analytical engine. "
            "The source text is split into numbered paragraphs labeled [P1], [P2], etc. "
            "CRITICAL GROUNDING RULES:\n"
            "1. Base every statement strictly on the provided source text—never invent facts, numbers, or claims.\n"
            "2. Inside the Markdown `summary`, append inline paragraph citations like [P1] or [P3] at the end of sentences or bullets. "
            "Do not start summary with a # document title heading.\n"
            "3. In `citations`, provide 3 to 5 of the most important factual takeaways. Each `anchor_quote` MUST be copied "
            "VERBATIM (exact words, untranslated, 8 to 25 words) from the cited paragraph so our backend can verify it.\n"
            f"4. Write all analytical output fields (including `lens_data`) in {target_language}. "
            "Keep verbatim quotes (`citations[].anchor_quote` and any `exact_quote`) in the original source text language.\n"
            f"5. {length_rules.get(length_format, length_rules['Short'])} "
            f"{level_rules.get(reading_level, level_rules['General Public'])}\n"
            "6. For `audit`: estimate `fact_opinion_ratio` so fact_pct + opinion_pct + speculation_pct = 100. "
            "In `bias_radar`, flag loaded language, emotional triggers, and missing perspectives honestly (use empty lists if genuinely neutral). "
            "Put `claims` INSIDE `audit.claims` (NEVER as a top-level key), verifying whether the article provides data or named "
            "sources for each claim (`supported`, `partially_supported`, or `unverified`).\n"
            "7. For `entities`: extract up to 8 high-signal People, Organizations, Locations, Dates, and statistical/financial Metrics with their [P#] paragraph_id.\n"
            "8. For `argument_map`: map the article's central `thesis`, 2-4 `supporting_points`, any `counterarguments` or caveats present in the text, and final `conclusion`.\n"
            f"9. {lens_cfg['prompt']}\n"
            "10. Keep every field concise so the entire JSON object stays compact and valid."
        )

        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": prompt_source},
        ]

        validated = await SummarizerService._request_structured_summary(messages, lens_cfg)
        payload = validated.model_dump()

        # Deterministic Python verification & sanitization
        payload["lens"] = clean_lens
        payload["citations"] = verify_citations(payload["citations"], paragraphs)
        payload["metrics"] = compute_text_metrics(text, payload["summary"])
        payload["metrics"]["chunked"] = chunk_meta["chunked"]
        payload["metrics"]["chunk_count"] = chunk_meta["chunk_count"]
        payload["paragraphs"] = paragraphs
        payload = sanitize_phase2_payload(payload, len(paragraphs))
        payload["lens_data"] = sanitize_lens_data(clean_lens, payload.get("lens_data", {}), paragraphs)

        return json.dumps(payload, ensure_ascii=False)

   
    @staticmethod
    async def chat_with_article(
        article_text: str,
        question: str,
        target_language: str = "English",
    ) -> str:
        paragraphs = index_paragraphs(article_text)
        relevant_paragraphs = select_relevant_paragraphs_for_chat(paragraphs, question)
        indexed_text = format_indexed_text(relevant_paragraphs)

        system_prompt = (
            "You are a strictly grounded document Q&A assistant. "
            "The article is labeled with paragraph IDs [P1], [P2], etc. "
            "Use ONLY facts explicitly present in the provided article. "
            "Cite supporting paragraphs inline using [P1], [P2], etc. "
            "If the article does not answer the question or omits a detail, explicitly respond: "
            "'Not stated in the source text.' (translated naturally into the target language) — never guess or use outside knowledge. "
            f"Respond in {target_language} using clean Markdown."
        )

        models_to_try = [CHAT_MODEL]
        if FALLBACK_SUMMARY_MODEL and FALLBACK_SUMMARY_MODEL != CHAT_MODEL:
            models_to_try.append(FALLBACK_SUMMARY_MODEL)

        last_err: Optional[Exception] = None
        for model_name in models_to_try:
            try:
                response = await client.chat.completions.create(
                    **_build_kwargs(
                        model=model_name,
                        temperature=0.1,
                        max_completion_tokens=1024,
                        messages=[
                            {"role": "system", "content": system_prompt},
                            {
                                "role": "user",
                                "content": f"Indexed Article:\n{indexed_text}\n\nQuestion: {question}",
                            },
                        ],
                    )
                )
                content = ""
                if response.choices and response.choices[0].message:
                    content = (response.choices[0].message.content or "").strip()
                if content:
                    return content
                last_err = ValueError("Empty content returned by chat model.")
            except (APIError, ValueError) as exc:
                print(f"[Chat] Attempt failed (model={model_name}): {exc}")
                last_err = exc

        raise RuntimeError(f"Chat completion failed: {last_err}")