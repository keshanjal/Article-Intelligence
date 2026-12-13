import hashlib
import json
import os
from typing import Any, Dict, List

from dotenv import load_dotenv
from groq import APIError, AsyncGroq
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from services.lenses import enforce_strict_json_schema

load_dotenv()

client = AsyncGroq(api_key=os.getenv("GROQ_API_KEY"))
SYNTHESIS_MODEL = os.getenv("GROQ_SUMMARY_MODEL", "openai/gpt-oss-20b")
FALLBACK_MODEL = os.getenv("GROQ_FALLBACK_MODEL", "openai/gpt-oss-120b")


class SynthesisPoint(BaseModel):
    model_config = ConfigDict(extra="forbid")
    topic: str = Field(..., description="Short headline for the agreement, contradiction, or insight.")
    detail: str = Field(..., description="Clear explanation with inline [D1], [D2] source references.")
    doc_ids: List[int] = Field(..., description="1-based document numbers involved (e.g. [1, 2]).")


class UniqueDocInsight(BaseModel):
    model_config = ConfigDict(extra="forbid")
    doc_id: int = Field(..., description="1-based document number (e.g. 1 for [D1]).")
    doc_title: str = Field(..., description="Short title of the document.")
    unique_takeaway: str = Field(..., description="Key insight found exclusively in this source.")


class MultiDocSynthesisOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    executive_synthesis: str = Field(
        ...,
        description=(
            "2-paragraph Markdown synthesis comparing all selected sources with [D1], [D2] citations. "
            "Explicitly note duplicate/same-source lenses and unrelated outlier documents."
        ),
    )
    agreements: List[SynthesisPoint] = Field(
        ...,
        description="0 to 5 genuine points where two or more documents agree (empty list if unrelated).",
    )
    contradictions: List[SynthesisPoint] = Field(
        ...,
        description="0 to 4 points where documents disagree, conflict, or show differing numbers/framing.",
    )
    unique_insights: List[UniqueDocInsight] = Field(
        ...,
        description="Exactly one distinct takeaway per compared document [D1]..[Dn].",
    )
    outlier_notes: List[str] = Field(
        ...,
        description="Notes calling out documents on a different topic/domain or duplicate sources (empty list if none).",
    )
    open_questions: List[str] = Field(
        ...,
        description="2 to 3 unresolved questions or blind spots across all sources combined.",
    )


SYNTHESIS_SCHEMA = enforce_strict_json_schema(MultiDocSynthesisOutput.model_json_schema())


def _content_fingerprint(doc: Dict[str, Any]) -> str:
    text = (doc.get("full_text") or "").strip()
    if not text:
        text = json.dumps(doc.get("summary_data") or {}, sort_keys=True)
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:10]


def _build_doc_context(docs: List[Dict[str, Any]]) -> str:
    blocks = []
    fp_counts: Dict[str, int] = {}
    fingerprints = [_content_fingerprint(d) for d in docs]
    for fp in fingerprints:
        fp_counts[fp] = fp_counts.get(fp, 0) + 1

    for idx, (doc, fp) in enumerate(zip(docs, fingerprints), start=1):
        sdata = doc.get("summary_data") or {}
        lens_name = doc.get("lens") or sdata.get("lens") or "default"
        dup_note = "SAME_SOURCE_CLUSTER" if fp_counts[fp] > 1 else "DISTINCT_SOURCE"
        excerpt = (doc.get("full_text") or "")[:3200]
        blocks.append(
            f"=== [D{idx}] {doc.get('source_label', f'Document {idx}')} "
            f"(type={doc.get('source_type', 'text')}, lens={lens_name}, cluster={dup_note}, fp={fp}) ===\n"
            f"Summary: {sdata.get('summary', '')}\n"
            f"Sentiment/Tone: {sdata.get('sentiment', 'N/A')} / {sdata.get('tone', 'N/A')}\n"
            f"Source Excerpt:\n{excerpt}"
        )
    return "\n\n".join(blocks)


class SynthesisService:
    @staticmethod
    async def compare_documents(
        docs: List[Dict[str, Any]],
        target_language: str = "English",
    ) -> Dict[str, Any]:
        combined_context = _build_doc_context(docs)
        system_prompt = (
            "You are Article Intelligence's Cross-Document Synthesis Engine. "
            "You are given 2 to 5 documents labeled [D1], [D2], etc. "
            "CRITICAL RULES:\n"
            "1. Compare ONLY facts, arguments, and figures explicitly present in [D1]..[Dn].\n"
            "2. Respect `cluster` and `fp`: if multiple docs share `SAME_SOURCE_CLUSTER`, explain they are different lenses/views of the same source rather than independent corroboration.\n"
            "3. Never force unrelated documents into `agreements`—return `[]` if there is no real overlap, and list domain mismatches in `outlier_notes`.\n"
            "4. `unique_insights` MUST include exactly one entry for EVERY doc_id from 1 to N so minority/outlier docs are never collapsed.\n"
            "5. Cite inline with [D1], [D2] and write all fields in "
            f"{target_language}."
        )

        attempts = [
            (SYNTHESIS_MODEL, True, 4096),
            (SYNTHESIS_MODEL, False, 5120),
            (FALLBACK_MODEL, False, 6144),
        ]

        last_err = None
        for model_name, strict_mode, max_tokens in attempts:
            try:
                kwargs = {
                    "model": model_name,
                    "temperature": 0.2,
                    "max_completion_tokens": max_tokens,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": combined_context},
                    ],
                    "response_format": {
                        "type": "json_schema",
                        "json_schema": {
                            "name": "article_intelligence_compare_v6",
                            "strict": strict_mode,
                            "schema": SYNTHESIS_SCHEMA,
                        },
                    },
                }
                if "gpt-oss" in model_name.lower():
                    kwargs["reasoning_effort"] = "low"

                resp = await client.chat.completions.create(**kwargs)
                raw = (resp.choices[0].message.content or "").strip()
                validated = MultiDocSynthesisOutput.model_validate_json(raw)
                result = validated.model_dump()
                result["documents"] = [
                    {
                        "doc_id": idx,
                        "history_id": d["history_id"],
                        "title": d["source_label"],
                        "source_type": d["source_type"],
                        "fingerprint": _content_fingerprint(d),
                    }
                    for idx, d in enumerate(docs, start=1)
                ]
                return result
            except (APIError, ValidationError, ValueError) as exc:
                last_err = exc

        raise RuntimeError(f"Cross-document synthesis failed: {last_err}")

    @staticmethod
    async def chat_across_documents(
        docs: List[Dict[str, Any]],
        question: str,
        target_language: str = "English",
    ) -> str:
        combined_context = _build_doc_context(docs)
        system_prompt = (
            "You are a grounded multi-document research assistant. "
            "Use ONLY facts from the provided documents [D1], [D2], etc. "
            "Always cite which document(s) support your answer using [D1], [D2]. "
            "If none of the documents contain the answer, respond: 'Not stated in the selected documents.' "
            f"Respond in {target_language} using clean Markdown."
        )

        kwargs = {
            "model": SYNTHESIS_MODEL,
            "temperature": 0.1,
            "max_completion_tokens": 1200,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"{combined_context}\n\nQuestion: {question}"},
            ],
        }
        if "gpt-oss" in SYNTHESIS_MODEL.lower():
            kwargs["reasoning_effort"] = "low"

        resp = await client.chat.completions.create(**kwargs)
        return (resp.choices[0].message.content or "").strip()