from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, HttpUrl


# ==========================================
# Request Schemas
# ==========================================
class TextSummarizeRequest(BaseModel):
    content: str
    target_language: str = "English"
    length_format: str = "Short"
    reading_level: str = "General Public"
    lens: str = "quick_brief"


class UrlSummarizeRequest(BaseModel):
    url: HttpUrl
    target_language: str = "English"
    length_format: str = "Short"
    reading_level: str = "General Public"
    lens: str = "quick_brief"


class TranscriptSegment(BaseModel):
    text: str
    start: float = 0.0


class YouTubeSummarizeRequest(BaseModel):
    url: HttpUrl
    target_language: str = "English"
    length_format: str = "Short"
    reading_level: str = "General Public"
    lens: str = "quick_brief"
    transcript_segments: Optional[List[TranscriptSegment]] = None
    video_title: Optional[str] = None


class PodcastSummarizeRequest(BaseModel):
    url: HttpUrl
    target_language: str = "English"
    length_format: str = "Short"
    reading_level: str = "General Public"
    lens: str = "quick_brief"


class ChatRequest(BaseModel):
    article_text: str
    question: str
    language: str = "English"
    history_id: Optional[int] = None


class SummarizeResponse(BaseModel):
    summary: str
    full_text: str
    cached: bool = False
    lens: str = "quick_brief"
    source_meta: Optional[Dict[str, Any]] = None
    history_id: Optional[int] = None
    chat_history: List[Dict[str, str]] = Field(default_factory=list)


# ==========================================
# Groq Strict Structured Output Schemas (Phase 1 & 2 Base)
# ==========================================
class KeyTerm(BaseModel):
    model_config = ConfigDict(extra="forbid")
    term: str = Field(..., description="Important term or concept from the article.")
    definition: str = Field(..., description="Clear definition written in the target language.")


class CitationAnchor(BaseModel):
    model_config = ConfigDict(extra="forbid")
    paragraph_id: int = Field(..., description="1-based paragraph number (e.g. 1 for [P1]).")
    claim: str = Field(..., description="Concise summary of the fact or claim written in the target language.")
    anchor_quote: str = Field(
        ...,
        description="Exact verbatim substring (8-25 words) copied directly from that paragraph in the ORIGINAL source language.",
    )


class SemanticComplexity(BaseModel):
    model_config = ConfigDict(extra="forbid")
    level: str = Field(..., description="One of: Introductory, Intermediate, Advanced, Expert.")
    score: int = Field(..., description="Semantic difficulty score from 1 (very simple) to 10 (dense expert jargon).")
    rationale: str = Field(..., description="One short sentence explaining the complexity in the target language.")


class FactOpinionRatio(BaseModel):
    model_config = ConfigDict(extra="forbid")
    fact_pct: int = Field(..., description="Estimated percentage (0-100) of verifiable factual statements.")
    opinion_pct: int = Field(..., description="Estimated percentage (0-100) of author opinions or value judgments.")
    speculation_pct: int = Field(..., description="Estimated percentage (0-100) of predictions, forecasts, or speculation.")


class BiasRadar(BaseModel):
    model_config = ConfigDict(extra="forbid")
    framing_direction: str = Field(
        ...,
        description="Concise label describing the framing in target language (e.g. Balanced, Slightly Favorable, Strongly Critical, Promotional).",
    )
    loaded_language: List[str] = Field(
        ...,
        description="Up to 5 emotionally charged or loaded phrases found in the text (empty list if neutral).",
    )
    emotional_triggers: List[str] = Field(
        ...,
        description="Up to 4 rhetorical or emotional appeals used (e.g. urgency, fear, authority; empty list if none).",
    )
    missing_perspectives: List[str] = Field(
        ...,
        description="1 to 3 relevant counter-viewpoints, stakeholders, or context omitted by the author.",
    )


class ClaimCheck(BaseModel):
    model_config = ConfigDict(extra="forbid")
    claim: str = Field(..., description="A major claim made in the article, written in the target language.")
    evidence_status: Literal["supported", "partially_supported", "unverified"] = Field(
        ...,
        description="Whether the article itself backs the claim with cited data, named sources, or concrete evidence.",
    )
    evidence_note: str = Field(
        ...,
        description="Brief note explaining what evidence is cited or missing in the article, written in the target language.",
    )
    paragraph_id: int = Field(..., description="1-based source paragraph number [P#] where this claim appears.")


class AuditReport(BaseModel):
    model_config = ConfigDict(extra="forbid")
    fact_opinion_ratio: FactOpinionRatio
    bias_radar: BiasRadar
    claims: List[ClaimCheck] = Field(..., description="3 to 5 major claims audited for in-text evidence.")


class EntityItem(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(..., description="Entity name, date, or key statistical/financial figure.")
    category: Literal["Person", "Organization", "Location", "Date", "Metric"] = Field(
        ...,
        description="Entity category: Person, Organization, Location, Date, or Metric (financial/statistical figure).",
    )
    role_or_context: str = Field(..., description="Short description of this entity's role or significance in the target language.")
    paragraph_id: int = Field(..., description="1-based source paragraph number [P#] where this entity appears.")


class ArgumentNode(BaseModel):
    model_config = ConfigDict(extra="forbid")
    label: str = Field(..., description="Short headline (3-8 words) for the mind-map node in target language.")
    detail: str = Field(..., description="One crisp sentence explaining this point in target language.")
    paragraph_id: int = Field(..., description="1-based source paragraph number [P#] supporting this node.")


class ArgumentMap(BaseModel):
    model_config = ConfigDict(extra="forbid")
    thesis: str = Field(..., description="Central thesis or main question of the article in target language.")
    supporting_points: List[ArgumentNode] = Field(..., description="2 to 4 key supporting arguments.")
    counterarguments: List[ArgumentNode] = Field(
        ...,
        description="0 to 3 counterarguments, caveats, or limitations mentioned in the text (empty list if none).",
    )
    conclusion: str = Field(..., description="Final conclusion or takeaway of the article in target language.")


class SummaryOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    summary: str = Field(
        ...,
        description="Well-structured Markdown summary in the target language with inline paragraph citations like [P1] or [P2].",
    )
    sentiment: str = Field(..., description="Overall sentiment, e.g. Positive, Neutral, Negative, Mixed.")
    tone: str = Field(..., description="Author's writing tone, e.g. Analytical, Persuasive, Informative.")
    key_terms: List[KeyTerm] = Field(..., description="3 to 6 key vocabulary terms with definitions.")
    citations: List[CitationAnchor] = Field(
        ...,
        description="3 to 6 key grounded citations with exact verbatim anchor_quote substrings from the source paragraphs.",
    )
    semantic_complexity: SemanticComplexity = Field(
        ...,
        description="Semantic difficulty assessment that complements surface readability formulas.",
    )
    audit: AuditReport = Field(
        ...,
        description="Fact vs opinion breakdown, bias/framing radar, and claim-to-evidence verification.",
    )
    entities: List[EntityItem] = Field(
        ...,
        description="Up to 10 key People, Organizations, Locations, Dates, and Financial/Statistical Metrics.",
    )
    argument_map: ArgumentMap = Field(
        ...,
        description="Structured Thesis -> Supporting -> Counterarguments -> Conclusion map for visual rendering.",
    )

class CompareRequest(BaseModel):
     history_ids: List[int] = Field(..., min_length=2, max_length=5)
     target_language: str = "English"


class CompareChatRequest(BaseModel):
    history_ids: List[int] = Field(..., min_length=2, max_length=5)
    question: str
    language: str = "English"


class CreateShareLinkRequest(BaseModel):
    history_id: Optional[int] = None
    summary_data: Optional[Dict[str, Any]] = None
    source_label: str = "Shared Analysis"
    source_type: str = "text"
    target_language: str = "English"
    length_format: str = "Short"
    reading_level: str = "General Public"
    lens: str = "quick_brief"
    source_meta: Optional[Dict[str, Any]] = None


class CreateIntegrationRequest(BaseModel):
    provider: Literal["slack", "discord", "teams", "webhook"]
    label: str
    webhook_url: HttpUrl


class PushWebhookRequest(BaseModel):
    integration_id: Optional[int] = None
    provider: Optional[Literal["slack", "discord", "teams", "webhook"]] = None
    webhook_url: Optional[HttpUrl] = None
    title: str = "Article Intelligence Summary"
    summary_data: Dict[str, Any]
    share_url: Optional[str] = None