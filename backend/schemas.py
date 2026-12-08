from pydantic import BaseModel, HttpUrl,ConfigDict, Field
from typing import Optional, Literal, List

class TextSummarizeRequest(BaseModel):
    content: str
    target_language: str = "English"
    length_format: Literal["Short", "Detailed", "Key points"] = "Short"
    reading_level: str = "General Public"

class UrlSummarizeRequest(BaseModel):
    url: HttpUrl
    target_language: str = "English"
    length_format: Literal["Short", "Detailed", "Key points"] = "Short"
    reading_level: str = "General Public"

class SummarizeResponse(BaseModel):
    original_text_preview: str
    full_text: str  # Allows the React frontend to cache the article for chat
    summary: str
    language: str
    length_format: str
    word_count_original: int

class ChatRequest(BaseModel):
    article_text: str
    question: str
    language: str = "English"
    history_id: Optional[int] = None


class KeyTerm(BaseModel):
    model_config = ConfigDict(extra="forbid")
    term: str = Field(..., description="Important term or concept from the article.")
    definition: str = Field(..., description="Clear definition written in the target language.")


class SummaryOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    summary: str = Field(..., description="Well-structured Markdown summary in the target language.")
    sentiment: str = Field(..., description="Overall sentiment, e.g. Positive, Neutral, Negative, Mixed.")
    tone: str = Field(..., description="Author's writing tone, e.g. Analytical, Persuasive, Informative.")
    key_terms: List[KeyTerm] = Field(..., description="3 to 6 key vocabulary terms with definitions.")