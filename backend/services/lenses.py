from typing import Any, Dict, List, Literal, Type
from pydantic import BaseModel, ConfigDict, Field

from schemas import SummaryOutput
from services.metrics import _normalize_for_match

DEFAULT_LENS = "quick_brief"

VALID_LENSES = (
    "quick_brief",
    "study_companion",
    "executive_brief",
    "deep_literature_audit",
    "repurpose_studio",
    "clause_risk_scanner",
)


def normalize_lens(lens: str) -> str:
    clean = (lens or DEFAULT_LENS).strip().lower()
    return clean if clean in VALID_LENSES else DEFAULT_LENS


def enforce_strict_json_schema(schema: dict) -> dict:
    """Recursively enforce Groq Strict Mode JSON Schema constraints."""
    if isinstance(schema, dict):
        schema.pop("default", None)
        if schema.get("type") == "object" and "properties" in schema:
            schema["additionalProperties"] = False
            schema["required"] = list(schema["properties"].keys())
        for value in schema.values():
            enforce_strict_json_schema(value)
    elif isinstance(schema, list):
        for item in schema:
            enforce_strict_json_schema(item)
    return schema


# --- 1. Quick Brief & Fact Check ---
class QuickBriefData(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tldr_bullets: List[str] = Field(..., description="Exactly 3 ultra-concise TL;DR bullets in target language.")
    bottom_line: str = Field(..., description="One-sentence takeaway answering 'Why does this matter?' in target language.")
    fact_check_verdict: str = Field(..., description="Short reliability verdict based on in-text evidence in target language.")


class QuickBriefOutput(SummaryOutput):
    model_config = ConfigDict(extra="forbid")
    lens_data: QuickBriefData


# --- 2. Study Companion ---
class PrerequisiteConcept(BaseModel):
    model_config = ConfigDict(extra="forbid")
    concept: str = Field(..., description="Background concept the author assumes the reader knows.")
    explanation: str = Field(..., description="Short, beginner-friendly explanation in target language.")


class ConceptNode(BaseModel):
    model_config = ConfigDict(extra="forbid")
    topic: str = Field(..., description="Main concept or topic heading in target language.")
    subtopics: List[str] = Field(..., description="2 to 4 related sub-concepts or details.")


class QuizQuestion(BaseModel):
    model_config = ConfigDict(extra="forbid")
    question: str = Field(..., description="Comprehension question grounded in the text, in target language.")
    options: List[str] = Field(..., description="Exactly 4 answer choices in target language.")
    correct_index: int = Field(..., description="0-based index (0 to 3) of the correct option.")
    explanation: str = Field(..., description="Short explanation of why the answer is correct, in target language.")
    paragraph_id: int = Field(..., description="1-based source paragraph [P#] supporting the correct answer.")


class Flashcard(BaseModel):
    model_config = ConfigDict(extra="forbid")
    front: str = Field(..., description="Term, question, or prompt on the front of the flashcard.")
    back: str = Field(..., description="Concise answer or definition on the back of the flashcard.")


class StudyCompanionData(BaseModel):
    model_config = ConfigDict(extra="forbid")
    prerequisites: List[PrerequisiteConcept] = Field(..., description="2 to 3 background concepts needed first.")
    concept_hierarchy: List[ConceptNode] = Field(..., description="2 to 4 structured topic-to-subtopic groups.")
    quiz_questions: List[QuizQuestion] = Field(..., description="3 to 5 multiple-choice self-test questions.")
    flashcards: List[Flashcard] = Field(..., description="4 to 6 active-recall flashcards.")


class StudyCompanionOutput(SummaryOutput):
    model_config = ConfigDict(extra="forbid")
    lens_data: StudyCompanionData


# --- 3. Executive Brief ---
class ActionItem(BaseModel):
    model_config = ConfigDict(extra="forbid")
    action: str = Field(..., description="Concrete next step or decision item in target language.")
    priority: Literal["High", "Medium", "Low"]
    deadline_or_horizon: str = Field(..., description="Mentioned deadline or timeframe, or 'Not specified'.")
    paragraph_id: int = Field(..., description="1-based source paragraph [P#].")


class ExecutiveMetric(BaseModel):
    model_config = ConfigDict(extra="forbid")
    label: str = Field(..., description="Metric name (e.g. Revenue Growth, Adoption Rate).")
    value: str = Field(..., description="Exact figure or metric value from the source text.")
    paragraph_id: int = Field(..., description="1-based source paragraph [P#].")


class ExecutiveBriefData(BaseModel):
    model_config = ConfigDict(extra="forbid")
    bottom_line_impact: str = Field(..., description="2-sentence executive summary of strategic or business impact.")
    key_metrics: List[ExecutiveMetric] = Field(..., description="Up to 6 key figures or KPIs cited in the text.")
    pros: List[str] = Field(..., description="2 to 4 key advantages, opportunities, or upsides.")
    cons: List[str] = Field(..., description="2 to 4 key drawbacks, trade-offs, or constraints.")
    risks: List[str] = Field(..., description="2 to 4 operational, market, or execution risks.")
    action_items: List[ActionItem] = Field(..., description="2 to 5 concrete actionable takeaways.")


class ExecutiveBriefOutput(SummaryOutput):
    model_config = ConfigDict(extra="forbid")
    lens_data: ExecutiveBriefData


# --- 4. Deep Literature Audit ---
class CitedFinding(BaseModel):
    model_config = ConfigDict(extra="forbid")
    finding: str = Field(..., description="Core empirical finding or analytical conclusion in target language.")
    paragraph_id: int = Field(..., description="1-based source paragraph [P#].")


class DeepLiteratureData(BaseModel):
    model_config = ConfigDict(extra="forbid")
    research_question: str = Field(..., description="Primary question, hypothesis, or objective examined.")
    methodology: str = Field(..., description="Study design, analytical framework, or method used (or 'Not specified').")
    sample_and_data_basis: str = Field(..., description="Dataset, sample size, timeframe, or evidence base (or 'Not specified').")
    core_findings: List[CitedFinding] = Field(..., description="3 to 5 citation-anchored core findings.")
    limitations: List[str] = Field(..., description="2 to 4 methodological limitations, caveats, or open gaps.")


class DeepLiteratureOutput(SummaryOutput):
    model_config = ConfigDict(extra="forbid")
    lens_data: DeepLiteratureData


# --- 5. Repurpose Studio ---
class QuotableStat(BaseModel):
    model_config = ConfigDict(extra="forbid")
    stat_or_quote: str = Field(..., description="Punchy, shareable stat or quote grounded in the source.")
    paragraph_id: int = Field(..., description="1-based source paragraph [P#].")


class RepurposeStudioData(BaseModel):
    model_config = ConfigDict(extra="forbid")
    core_hooks: List[str] = Field(..., description="3 scroll-stopping opening hooks for social posts or videos.")
    quotable_stats: List[QuotableStat] = Field(..., description="2 to 4 high-impact stats or soundbites from the text.")
    social_thread_outline: List[str] = Field(..., description="4 to 6 sequential LinkedIn/X thread posts.")
    newsletter_blurb: str = Field(..., description="Ready-to-paste 1-paragraph newsletter summary in target language.")


class RepurposeStudioOutput(SummaryOutput):
    model_config = ConfigDict(extra="forbid")
    lens_data: RepurposeStudioData


# --- 6. Clause & Risk Scanner ---
class RiskClause(BaseModel):
    model_config = ConfigDict(extra="forbid")
    clause_title: str = Field(..., description="Short name of the obligation, policy rule, or risky clause.")
    severity: Literal["High", "Medium", "Low"]
    summary: str = Field(..., description="Plain-language explanation of the obligation or risk in target language.")
    exact_quote: str = Field(
        ...,
        description="Verbatim substring (8-25 words) from the source paragraph in original language.",
    )
    paragraph_id: int = Field(..., description="1-based source paragraph [P#].")


class ClauseRiskData(BaseModel):
    model_config = ConfigDict(extra="forbid")
    obligations: List[str] = Field(..., description="Key duties, compliance requirements, or rules stated in the text.")
    deadlines: List[str] = Field(..., description="Important dates, notice periods, or timelines (empty list if none).")
    financial_terms: List[str] = Field(..., description="Fees, penalties, liabilities, or monetary terms (empty list if none).")
    risky_clauses: List[RiskClause] = Field(..., description="2 to 5 notable or high-risk clauses with verbatim quotes.")


class ClauseRiskOutput(SummaryOutput):
    model_config = ConfigDict(extra="forbid")
    lens_data: ClauseRiskData


# --- Lens Registry ---
LENS_CONFIGS: Dict[str, Dict[str, Any]] = {
    "quick_brief": {
        "label": "Quick Brief & Fact Check",
        "schema_name": "article_intelligence_quick_brief_v3",
        "model": QuickBriefOutput,
        "prompt": (
            "LENS MODE: Quick Brief & Fact Check. Populate `lens_data` with exactly 3 high-signal `tldr_bullets`, "
            "a crisp one-sentence `bottom_line`, and an honest `fact_check_verdict` grounded in the text."
        ),
    },
    "study_companion": {
        "label": "Study Companion",
        "schema_name": "article_intelligence_study_companion_v3",
        "model": StudyCompanionOutput,
        "prompt": (
            "LENS MODE: Study Companion. Populate `lens_data` for active learning: 2-3 `prerequisites` the author assumes "
            "the reader knows, a `concept_hierarchy`, 3-5 comprehension `quiz_questions` (4 options each, 0-based `correct_index`, "
            "with `[P#]` paragraph_id), and 4-6 front/back `flashcards`."
        ),
    },
    "executive_brief": {
        "label": "Executive Brief",
        "schema_name": "article_intelligence_executive_brief_v3",
        "model": ExecutiveBriefOutput,
        "prompt": (
            "LENS MODE: Executive Brief. Populate `lens_data` for decision-makers: `bottom_line_impact`, `key_metrics` "
            "(exact numbers from the source with `paragraph_id`), balanced `pros` and `cons`, concrete `risks`, and "
            "prioritized `action_items` with deadlines (write 'Not specified' if no deadline appears)."
        ),
    },
    "deep_literature_audit": {
        "label": "Deep Literature Audit",
        "schema_name": "article_intelligence_literature_audit_v3",
        "model": DeepLiteratureOutput,
        "prompt": (
            "LENS MODE: Deep Literature Audit. Populate `lens_data` for researchers: `research_question`, `methodology`, "
            "`sample_and_data_basis` (explicitly write 'Not specified in source text' if absent), citation-anchored "
            "`core_findings`, and methodological `limitations`."
        ),
    },
    "repurpose_studio": {
        "label": "Repurpose Studio",
        "schema_name": "article_intelligence_repurpose_studio_v3",
        "model": RepurposeStudioOutput,
        "prompt": (
            "LENS MODE: Repurpose Studio. Populate `lens_data` for creators and marketers without fabricating any facts: "
            "3 scroll-stopping `core_hooks`, 2-4 `quotable_stats` cited with `paragraph_id`, a 4-6 post "
            "`social_thread_outline` for LinkedIn/X, and a ready-to-publish `newsletter_blurb`."
        ),
    },
    "clause_risk_scanner": {
        "label": "Clause & Risk Scanner",
        "schema_name": "article_intelligence_clause_risk_v3",
        "model": ClauseRiskOutput,
        "prompt": (
            "LENS MODE: Clause & Risk Scanner. Populate `lens_data` for policy, terms, or contract review: `obligations`, "
            "`deadlines`, `financial_terms`, and 2-5 `risky_clauses` rated High/Medium/Low with an EXACT verbatim "
            "`exact_quote` (8-25 words in original source language) and `paragraph_id`. Never invent clauses not in the text."
        ),
    },
}

# Pre-compile Strict Mode JSON schemas once at import time
for _lens_id, _cfg in LENS_CONFIGS.items():
    _cfg["json_schema"] = enforce_strict_json_schema(_cfg["model"].model_json_schema())


def get_lens_config(lens: str) -> Dict[str, Any]:
    return LENS_CONFIGS[normalize_lens(lens)]


def sanitize_lens_data(
    lens: str,
    lens_data: Dict[str, Any],
    paragraphs: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Deterministically clamp paragraph IDs, MCQ indices, and verify verbatim legal quotes."""
    if not isinstance(lens_data, dict):
        return {}

    max_pid = max(1, len(paragraphs))
    para_map = {p["id"]: _normalize_for_match(p["text"]) for p in paragraphs}

    def clamp_pid(pid: Any) -> int:
        try:
            val = int(pid)
        except (TypeError, ValueError):
            return 1
        return max(1, min(val, max_pid))

    if lens == "study_companion":
        for q in lens_data.get("quiz_questions", []):
            opts = q.get("options") or []
            try:
                idx = int(q.get("correct_index", 0))
            except (TypeError, ValueError):
                idx = 0
            q["correct_index"] = max(0, min(idx, max(0, len(opts) - 1)))
            q["paragraph_id"] = clamp_pid(q.get("paragraph_id"))

    elif lens == "executive_brief":
        for m in lens_data.get("key_metrics", []):
            m["paragraph_id"] = clamp_pid(m.get("paragraph_id"))
        for a in lens_data.get("action_items", []):
            a["paragraph_id"] = clamp_pid(a.get("paragraph_id"))

    elif lens == "deep_literature_audit":
        for f in lens_data.get("core_findings", []):
            f["paragraph_id"] = clamp_pid(f.get("paragraph_id"))

    elif lens == "repurpose_studio":
        for s in lens_data.get("quotable_stats", []):
            s["paragraph_id"] = clamp_pid(s.get("paragraph_id"))

    elif lens == "clause_risk_scanner":
        for clause in lens_data.get("risky_clauses", []):
            pid = clamp_pid(clause.get("paragraph_id"))
            quote = (clause.get("exact_quote") or "").strip()
            norm_q = _normalize_for_match(quote)
            verified = False
            if norm_q and len(norm_q) >= 8:
                if norm_q in para_map.get(pid, ""):
                    verified = True
                else:
                    for cand_id, cand_text in para_map.items():
                        if norm_q in cand_text:
                            pid = cand_id
                            verified = True
                            break
            clause["paragraph_id"] = pid
            clause["quote_verified"] = verified

    return lens_data