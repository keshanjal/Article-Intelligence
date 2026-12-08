from datetime import datetime, timezone
import hashlib
import io
import json
from typing import Optional

import edge_tts
from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from gtts import gTTS
from pydantic import BaseModel
from sqlalchemy.orm import Session

from auth import get_current_user, get_optional_user, router as auth_router
from database import Base, engine, get_db
from models import ChatMessage, SummaryCache, User, UserHistory
from schemas import ChatRequest, TextSummarizeRequest, UrlSummarizeRequest
from services.extractor import ContentExtractor
from services.summarizer import SummarizerService

from sqlalchemy.orm import Session, joinedload, selectinload

app = FastAPI(title="Multilingual AI Article Summarizer Backend", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create tables on startup (fine for initial rollout; use Alembic later)
# Base.metadata.create_all(bind=engine)
app.include_router(auth_router)


# --- Helpers ---
def build_cache_key(source_type: str, source_value: str, lang: str, length: str, level: str) -> str:
    raw = f"{source_type}|{source_value.strip()}|{lang}|{length}|{level}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def record_history(db: Session, user: Optional[User], cache_entry: SummaryCache) -> Optional[UserHistory]:
    if not user:
        return None
    existing = db.query(UserHistory).filter(
        UserHistory.user_id == user.id,
        UserHistory.cache_id == cache_entry.id,
    ).first()
    if existing:
        existing.created_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(existing)
        return existing

    row = UserHistory(user_id=user.id, cache_id=cache_entry.id)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


async def get_or_create_summary(
    *,
    db: Session,
    current_user: Optional[User],
    source_type: str,
    cache_identifier: str,
    source_label: str,
    extract_text_fn,
    target_language: str,
    length_format: str,
    reading_level: str,
):
    cache_key = build_cache_key(
        source_type, cache_identifier, target_language, length_format, reading_level
    )

    # 1. Check PostgreSQL cache first (instant response, zero Groq cost)
    cached = db.query(SummaryCache).filter(SummaryCache.cache_key == cache_key).first()
    if cached:
        history_row = record_history(db, current_user, cached)
        return {
            "summary": json.dumps(cached.summary_json),
            "full_text": cached.full_text,
            "cached": True,
            "history_id": history_row.id if history_row else None,
            "chat_history": (
                [{"role": m.role, "content": m.content} for m in history_row.messages]
                if history_row
                else []
            ),
        }

    # 2. Cache miss -> extract & summarize
    extracted_text = extract_text_fn()
    if not extracted_text or not extracted_text.strip():
        raise HTTPException(status_code=400, detail="Content cannot be empty.")

    raw_summary = await SummarizerService.process_summary(
        text=extracted_text,
        target_language=target_language,
        length_format=length_format,
        reading_level=reading_level,
    )
    parsed_json = json.loads(raw_summary)

    clean_json_str = raw_summary.replace("```json", "").replace("```", "").strip()
    try:
        parsed_json = json.loads(clean_json_str)
    except json.JSONDecodeError:
        raise HTTPException(status_code=502, detail="AI returned invalid JSON format. Please retry.")

    # 3. Persist to SummaryCache & UserHistory
    cache_entry = SummaryCache(
        cache_key=cache_key,
        source_type=source_type,
        source_label=source_label[:500],
        target_language=target_language,
        length_format=length_format,
        reading_level=reading_level,
        full_text=extracted_text,
        summary_json=parsed_json,
    )
    db.add(cache_entry)
    db.commit()
    db.refresh(cache_entry)

    history_row = record_history(db, current_user, cache_entry)
    return {
        "summary": json.dumps(parsed_json),
        "full_text": extracted_text,
        "cached": False,
        "history_id": history_row.id if history_row else None,
        "chat_history": [],
    }


# --- Health & Root ---
@app.get("/")
def read_root():
    return {
        "message": "AI Summarizer Backend API is running",
        "docs_url": "http://localhost:8000/docs",
    }


@app.get("/health")
def health_check():
    return {"status": "healthy", "service": "summarizer-api"}


# --- Summarize Endpoints (All Cached + History-Enabled) ---
@app.post("/api/summarize/text")
async def summarize_text(
    req: TextSummarizeRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    if not req.content.strip():
        raise HTTPException(status_code=400, detail="Article text cannot be empty.")

    text_hash = hashlib.sha256(req.content.strip().encode("utf-8")).hexdigest()
    preview_label = " ".join(req.content.strip().split())[:100]

    return await get_or_create_summary(
        db=db,
        current_user=current_user,
        source_type="text",
        cache_identifier=text_hash,
        source_label=preview_label,
        extract_text_fn=lambda: req.content,
        target_language=req.target_language,
        length_format=req.length_format,
        reading_level=req.reading_level,
    )


@app.post("/api/summarize/url")
async def summarize_url(
    req: UrlSummarizeRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    clean_url = str(req.url).strip()

    def extract_url():
        try:
            return ContentExtractor.extract_from_url(clean_url)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Failed to extract URL content: {str(e)}")

    return await get_or_create_summary(
        db=db,
        current_user=current_user,
        source_type="url",
        cache_identifier=clean_url,
        source_label=clean_url,
        extract_text_fn=extract_url,
        target_language=req.target_language,
        length_format=req.length_format,
        reading_level=req.reading_level,
    )


@app.post("/api/summarize/file")
async def summarize_file(
    file: UploadFile = File(...),
    target_language: str = Form("English"),
    length_format: str = Form("Short"),
    reading_level: str = Form("General Public"),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    content = await file.read()
    file_hash = hashlib.sha256(content).hexdigest()

    def extract_file():
        try:
            return ContentExtractor.extract_from_file(file.filename, content)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"File parsing error: {str(e)}")

    return await get_or_create_summary(
        db=db,
        current_user=current_user,
        source_type="file",
        cache_identifier=file_hash,
        source_label=file.filename or "Uploaded File",
        extract_text_fn=extract_file,
        target_language=target_language,
        length_format=length_format,
        reading_level=reading_level,
    )


# --- Chat ---
@app.post("/api/chat")
async def chat_article(
    req: ChatRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    answer = await SummarizerService.chat_with_article(
        article_text=req.article_text,
        question=req.question,
        target_language=req.language,
    )

    # Persist Q&A if signed in and linked to a history item owned by this user
    if current_user and req.history_id:
        history_row = db.query(UserHistory).filter(
            UserHistory.id == req.history_id,
            UserHistory.user_id == current_user.id,
        ).first()
        if history_row:
            db.add(ChatMessage(history_id=history_row.id, role="user", content=req.question.strip()))
            db.add(ChatMessage(history_id=history_row.id, role="ai", content=answer))
            db.commit()

    return {"answer": answer}


# --- TTS ---
class TTSRequest(BaseModel):
    text: str
    language: str = "English"


VOICE_MAP = {
    "Arabic": "ar-SA-ZariyahNeural",
    "Bengali": "bn-IN-TanishaaNeural",
    "Chinese (Mandarin)": "zh-CN-XiaoxiaoNeural",
    "English": "en-US-AriaNeural",
    "French": "fr-FR-DeniseNeural",
    "German": "de-DE-KatjaNeural",
    "Gujarati": "gu-IN-DhwaniNeural",
    "Hindi": "hi-IN-SwaraNeural",
    "Italian": "it-IT-ElsaNeural",
    "Japanese": "ja-JP-NanamiNeural",
    "Kannada": "kn-IN-SapnaNeural",
    "Korean": "ko-KR-SunHiNeural",
    "Malayalam": "ml-IN-SobhanaNeural",
    "Marathi": "mr-IN-AarohiNeural",
    "Portuguese": "pt-BR-FranciscaNeural",
    "Punjabi": "pa-IN-GurleenNeural",
    "Russian": "ru-RU-SvetlanaNeural",
    "Spanish": "es-ES-ElviraNeural",
    "Tamil": "ta-IN-PallaviNeural",
    "Telugu": "te-IN-ShrutiNeural",
    "Urdu": "ur-PK-UzmaNeural",
}

GTTS_LANG_MAP = {
    "Arabic": "ar", "Bengali": "bn", "Chinese (Mandarin)": "zh-CN",
    "English": "en", "French": "fr", "German": "de",
    "Gujarati": "gu", "Hindi": "hi", "Italian": "it",
    "Japanese": "ja", "Kannada": "kn", "Korean": "ko",
    "Malayalam": "ml", "Marathi": "mr", "Portuguese": "pt",
    "Punjabi": "pa", "Russian": "ru", "Spanish": "es",
    "Tamil": "ta", "Telugu": "te", "Urdu": "ur",
}


@app.post("/api/tts")
async def text_to_speech(request: TTSRequest):
    clean_text = request.text.replace("#", "").replace("*", "").replace("`", "").strip()
    if not clean_text:
        raise HTTPException(status_code=400, detail="Text cannot be empty")

    # 1. Try Edge-TTS first (Neural voices)
    try:
        voice = VOICE_MAP.get(request.language, "en-US-AriaNeural")
        communicate = edge_tts.Communicate(clean_text, voice)
        audio_buffer = io.BytesIO()
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio_buffer.write(chunk["data"])
        if audio_buffer.tell() > 0:
            audio_buffer.seek(0)
            return StreamingResponse(audio_buffer, media_type="audio/mpeg")
    except Exception as e:
        print(f"[TTS] edge-tts failed ({e}), falling back to gTTS...")

    # 2. Fallback to gTTS
    try:
        audio_buffer = io.BytesIO()
        lang_code = GTTS_LANG_MAP.get(request.language, "en")
        tts = gTTS(text=clean_text, lang=lang_code)
        tts.write_to_fp(audio_buffer)
        audio_buffer.seek(0)
        return StreamingResponse(audio_buffer, media_type="audio/mpeg")
    except Exception as e:
        print(f"[TTS] gTTS also failed: {e}")
        raise HTTPException(status_code=500, detail=f"TTS failed: {str(e)}")


# --- History ---
@app.get("/api/history")
def get_history(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rows = (
        db.query(UserHistory)
        .options(
            joinedload(UserHistory.summary),
            selectinload(UserHistory.messages),
        )
        .filter(UserHistory.user_id == current_user.id)
        .order_by(UserHistory.created_at.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "history_id": row.id,
            "source_type": row.summary.source_type,
            "source_label": row.summary.source_label,
            "language": row.summary.target_language,
            "length": row.summary.length_format,
            "reading_level": row.summary.reading_level,
            "summary_data": row.summary.summary_json,
            "full_text": row.summary.full_text,
            "chat_history": [{"role": m.role, "content": m.content} for m in row.messages],
            "created_at": row.created_at.isoformat(),
        }
        for row in rows
    ]


@app.delete("/api/history/{history_id}")
def delete_history(
    history_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = db.query(UserHistory).filter(
        UserHistory.id == history_id, UserHistory.user_id == current_user.id
    ).first()
    if not row:
        raise HTTPException(status_code=404, detail="History item not found")
    db.delete(row)
    db.commit()
    return {"deleted": True}