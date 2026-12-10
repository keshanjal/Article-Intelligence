# This module owns all deterministic math and verification so the LLM never guesses statistics or fabricates quotes:
import re
from typing import Any, Dict, List, Optional

try:
    import textstat
except ImportError:
    textstat = None

AVG_WPM = 238  # Standard adult non-fiction reading speed


def _normalize_for_match(text: str) -> str:
    """Normalize whitespace and smart quotes for reliable verbatim substring matching."""
    if not text:
        return ""
    replacements = {
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2013": "-",
        "\u2014": "-",
        "\u00a0": " ",
    }
    for old, new in replacements.items():
        text = text.replace(old, new)
    return re.sub(r"\s+", " ", text).strip().lower()


def _is_predominantly_latin(text: str) -> bool:
    letters = [ch for ch in text if ch.isalpha()]
    if len(letters) < 40:
        return False
    latin_count = sum(1 for ch in letters if "a" <= ch.lower() <= "z")
    return (latin_count / len(letters)) >= 0.75


def _count_words(text: str) -> int:
    clean = re.sub(r"\[P\d+(?:\s*,\s*P?\d+)*\]", "", text or "")
    return len(re.findall(r"\S+", clean))


def index_paragraphs(full_text: str) -> List[Dict[str, Any]]:
    """Split article text into clean indexed paragraphs: [{'id': 1, 'label': 'P1', 'text': '...'}]."""
    if not full_text or not full_text.strip():
        return []

    normalized = full_text.replace("\r\n", "\n").strip()
    raw_blocks = [b.strip() for b in re.split(r"\n\s*\n+", normalized) if b.strip()]

    # Fallback: if extracted text has single newlines only, split by lines and group very short lines
    if len(raw_blocks) == 1:
        lines = [line.strip() for line in normalized.split("\n") if line.strip()]
        if len(lines) > 1:
            raw_blocks = lines
        else:
            # Split one huge wall of text every ~3 sentences so citations stay granular
            sentences = re.split(r"(?<=[.!?])\s+", normalized)
            raw_blocks = [
                " ".join(sentences[i : i + 3]).strip()
                for i in range(0, len(sentences), 3)
                if " ".join(sentences[i : i + 3]).strip()
            ]

    paragraphs: List[Dict[str, Any]] = []
    for idx, block in enumerate(raw_blocks, start=1):
        paragraphs.append({
            "id": idx,
            "label": f"P{idx}",
            "text": block,
        })
    return paragraphs


def format_indexed_text(paragraphs: List[Dict[str, Any]]) -> str:
    """Render paragraphs with [P1], [P2] prefixes for grounded LLM prompting."""
    return "\n\n".join(f"[{p['label']}] {p['text']}" for p in paragraphs)


def verify_citations(
    citations: List[Dict[str, Any]],
    paragraphs: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """Verify each citation's anchor_quote verbatim against indexed source paragraphs."""
    para_map = {p["id"]: _normalize_for_match(p["text"]) for p in paragraphs}
    valid_ids = set(para_map.keys())
    verified_list: List[Dict[str, Any]] = []

    for item in citations:
        pid = item.get("paragraph_id")
        quote = (item.get("anchor_quote") or "").strip()
        norm_quote = _normalize_for_match(quote)

        verified = False
        matched_pid = pid if pid in valid_ids else None

        if norm_quote and len(norm_quote) >= 8:
            # 1. Check the exact cited paragraph first
            if matched_pid and norm_quote in para_map[matched_pid]:
                verified = True
            else:
                # 2. Search all paragraphs in case the model was off by a paragraph index
                for candidate_id, norm_para in para_map.items():
                    if norm_quote in norm_para:
                        matched_pid = candidate_id
                        verified = True
                        break

        verified_list.append({
            "paragraph_id": matched_pid or (pid if pid in valid_ids else 1),
            "claim": (item.get("claim") or "").strip(),
            "anchor_quote": quote,
            "verified": verified,
        })

    return verified_list


def compute_text_metrics(original_text: str, summary_text: str) -> Dict[str, Any]:
    """Deterministically compute word counts, compression ratio, time saved, and readability."""
    orig_words = _count_words(original_text)
    sum_words = _count_words(summary_text)

    compression_pct = (
        round(max(0.0, (1 - (sum_words / orig_words)) * 100), 1)
        if orig_words > 0
        else 0.0
    )

    orig_min = round(orig_words / AVG_WPM, 1) if orig_words > 0 else 0.0
    sum_min = round(sum_words / AVG_WPM, 1) if sum_words > 0 else 0.0
    saved_min = round(max(0.0, orig_min - sum_min), 1)

    flesch_ease: Optional[float] = None
    fk_grade: Optional[float] = None
    gunning_fog: Optional[float] = None

    if textstat and orig_words >= 30 and _is_predominantly_latin(original_text):
        try:
            flesch_ease = round(float(textstat.flesch_reading_ease(original_text)), 1)
            fk_grade = round(max(0.0, float(textstat.flesch_kincaid_grade(original_text))), 1)
            gunning_fog = round(max(0.0, float(textstat.gunning_fog(original_text))), 1)
        except Exception:
            pass

    return {
        "original_word_count": orig_words,
        "summary_word_count": sum_words,
        "compression_ratio_pct": compression_pct,
        "original_read_time_min": orig_min,
        "summary_read_time_min": sum_min,
        "time_saved_min": saved_min,
        "flesch_reading_ease": flesch_ease,
        "flesch_kincaid_grade": fk_grade,
        "gunning_fog": gunning_fog,
    }

def sanitize_phase2_payload(payload: Dict[str, Any], max_paragraph_id: int) -> Dict[str, Any]:
    """Normalize Fact/Opinion/Speculation to sum to 100 and clamp all paragraph_ids safely."""
    max_pid = max(1, max_paragraph_id)

    def clamp_pid(pid: Any) -> int:
        try:
            val = int(pid)
        except (TypeError, ValueError):
            return 1
        return max(1, min(val, max_pid))

    audit = payload.get("audit")
    if isinstance(audit, dict):
        ratio = audit.get("fact_opinion_ratio")
        if isinstance(ratio, dict):
            f = max(0, int(ratio.get("fact_pct", 0)))
            o = max(0, int(ratio.get("opinion_pct", 0)))
            s = max(0, int(ratio.get("speculation_pct", 0)))
            total = f + o + s
            if total == 0:
                f, o, s = 100, 0, 0
            else:
                f = round((f / total) * 100)
                o = round((o / total) * 100)
                s = max(0, 100 - f - o)
                if f + o + s != 100:
                    f = max(0, 100 - o - s)
            ratio["fact_pct"], ratio["opinion_pct"], ratio["speculation_pct"] = f, o, s

        for claim in audit.get("claims", []):
            claim["paragraph_id"] = clamp_pid(claim.get("paragraph_id"))

    for ent in payload.get("entities", []):
        ent["paragraph_id"] = clamp_pid(ent.get("paragraph_id"))

    arg_map = payload.get("argument_map")
    if isinstance(arg_map, dict):
        for node in arg_map.get("supporting_points", []):
            node["paragraph_id"] = clamp_pid(node.get("paragraph_id"))
        for node in arg_map.get("counterarguments", []):
            node["paragraph_id"] = clamp_pid(node.get("paragraph_id"))

    return payload