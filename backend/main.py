import hashlib
import html
import inspect
import io
import json
import os
import re
import secrets
from datetime import datetime, timedelta, timezone
from typing import List, Literal, Optional

import edge_tts
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, StreamingResponse
from gtts import gTTS
from pydantic import BaseModel, Field
from sqlalchemy import case, func
from sqlalchemy.orm import Session, joinedload, selectinload

from auth import get_current_user, get_optional_user, router as auth_router
from database import Base, engine, get_db
from models import AnalyticsEvent, Base, ChatMessage, SummaryCache, User, UserHistory, UserIntegration
from schemas import (
    ChatRequest,
    CompareChatRequest,
    CompareRequest,
    CreateIntegrationRequest,
    CreateShareLinkRequest,
    PodcastSummarizeRequest,
    PushWebhookRequest,
    TextSummarizeRequest,
    UrlSummarizeRequest,
    YouTubeSummarizeRequest,
)
from services.extractor import ContentExtractor
from services.lenses import normalize_lens
from services.media_extractor import (
    AUDIO_EXTENSIONS,
    extract_youtube_video_id,
    fetch_youtube_transcript_segments,
    group_timed_segments_into_paragraphs,
    resolve_podcast_audio_url,
    transcribe_audio_with_groq,
)
from services.summarizer import SummarizerService, client as groq_client
from services.synthesis import SynthesisService
from services.webhooks import send_webhook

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

ANALYTICS_ADMIN_KEY = os.getenv("ANALYTICS_ADMIN_KEY", "")


# --- Analytics Helpers ---
def _actor_meta(current_user: Optional[User]) -> tuple[str, Optional[int]]:
    if current_user is not None:
        return "authenticated", current_user.id
    return "guest", None


def _visitor_id_from_request(request: Optional[Request], fallback: str = "server") -> str:
    if request is None:
        return fallback[:64]
    raw = (request.headers.get("X-Visitor-Id") or fallback or "server").strip()
    return (raw or "server")[:64]


def record_analytics_event(
    db: Session,
    *,
    event_type: str,
    current_user: Optional[User],
    visitor_id: str,
    lens: Optional[str] = None,
    source_type: Optional[str] = None,
    doc_count: Optional[int] = None,
) -> None:
    actor_type, user_id = _actor_meta(current_user)
    row = AnalyticsEvent(
        event_type=event_type,
        actor_type=actor_type,
        user_id=user_id,
        visitor_id=(visitor_id or "server")[:64],
        lens=lens,
        source_type=source_type,
        doc_count=doc_count,
    )
    db.add(row)
    db.commit()


class AnalyticsEventIn(BaseModel):
    event_type: Literal["page_visit", "analysis_generated", "cross_compare"]
    visitor_id: str = Field(..., min_length=4, max_length=64)
    lens: Optional[str] = None
    source_type: Optional[str] = None
    doc_count: Optional[int] = None


# --- Helpers ---
def build_cache_key(
    source_type: str,
    source_value: str,
    lang: str,
    length: str,
    level: str,
    lens: str = "quick_brief",
) -> str:
    clean_lens = normalize_lens(lens)
    raw = f"{source_type}|{source_value.strip()}|{lang}|{length}|{level}|{clean_lens}"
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
    request: Optional[Request] = None,
    source_type: str,
    cache_identifier: str,
    source_label: str,
    extract_text_fn,
    target_language: str,
    length_format: str,
    reading_level: str,
    lens: str = "quick_brief",
    source_meta: Optional[dict] = None,
):
    clean_lens = normalize_lens(lens)
    cache_key = build_cache_key(
        source_type, cache_identifier, target_language, length_format, reading_level, clean_lens,
    )

    # 1. Check PostgreSQL cache first (instant response, zero Groq cost)
    cached = db.query(SummaryCache).filter(SummaryCache.cache_key == cache_key).first()
    if cached:
        history_row = record_history(db, current_user, cached)
        return {
            "summary": json.dumps(cached.summary_json),
            "full_text": cached.full_text,
            "cached": True,
            "lens": cached.lens or "quick_brief",
            "source_meta": cached.source_meta,
            "history_id": history_row.id if history_row else None,
            "chat_history": (
                [{"role": m.role, "content": m.content} for m in history_row.messages]
                if history_row
                else []
            ),
        }

    # 2. Cache miss -> extract & summarize
    raw_extracted = extract_text_fn()
    if inspect.isawaitable(raw_extracted):
        raw_extracted = await raw_extracted

    resolved_meta = source_meta
    if isinstance(raw_extracted, tuple):
        extracted_text, extra_meta = raw_extracted
        resolved_meta = {**(source_meta or {}), **(extra_meta or {})}
    else:
        extracted_text = raw_extracted

    if not extracted_text or not extracted_text.strip():
        raise HTTPException(status_code=400, detail="Content cannot be empty.")

    try:
        raw_summary = await SummarizerService.process_summary(
            text=extracted_text,
            target_language=target_language,
            length_format=length_format,
            reading_level=reading_level,
            lens=clean_lens,
        )
        parsed_json = json.loads(raw_summary)
    except HTTPException:
        raise
    except Exception as e:
        print(f"[Summarize] Upstream AI error: {e}")
        raise HTTPException(
            status_code=502,
            detail="AI analysis failed to validate structured output. Please retry.",
        )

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
        lens=clean_lens,
        source_meta=resolved_meta,
    )
    db.add(cache_entry)
    db.commit()
    db.refresh(cache_entry)

    # 4. Record fresh analysis generation event
    try:
        record_analytics_event(
            db,
            event_type="analysis_generated",
            current_user=current_user,
            visitor_id=_visitor_id_from_request(request),
            lens=clean_lens,
            source_type=source_type,
        )
    except Exception as analytics_err:
        print(f"[Analytics] Failed to record analysis_generated: {analytics_err}")

    history_row = record_history(db, current_user, cache_entry)
    return {
        "summary": json.dumps(parsed_json),
        "full_text": extracted_text,
        "cached": False,
        "lens": clean_lens,
        "source_meta": resolved_meta,
        "history_id": history_row.id if history_row else None,
        "chat_history": [],
    }


# --- Analytics Endpoints ---
@app.post("/api/analytics/event", status_code=202)
def ingest_analytics_event(
    payload: AnalyticsEventIn,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    record_analytics_event(
        db,
        event_type=payload.event_type,
        current_user=current_user,
        visitor_id=payload.visitor_id,
        lens=payload.lens,
        source_type=payload.source_type,
        doc_count=payload.doc_count,
    )
    actor_type, _ = _actor_meta(current_user)
    return {"ok": True, "actor_type": actor_type}


@app.get("/api/analytics/summary")
def get_analytics_summary(
    days: int = 30,
    x_analytics_key: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    if not ANALYTICS_ADMIN_KEY or x_analytics_key != ANALYTICS_ADMIN_KEY:
        raise HTTPException(status_code=403, detail="Forbidden")

    since = datetime.now(timezone.utc) - timedelta(days=max(1, min(days, 365)))

    rows = (
        db.query(
            AnalyticsEvent.actor_type,
            func.sum(case((AnalyticsEvent.event_type == "page_visit", 1), else_=0)).label("visits"),
            func.count(
                func.distinct(case((AnalyticsEvent.event_type == "page_visit", AnalyticsEvent.visitor_id)))
            ).label("unique_visitors"),
            func.sum(case((AnalyticsEvent.event_type == "analysis_generated", 1), else_=0)).label("analyses_generated"),
            func.sum(case((AnalyticsEvent.event_type == "cross_compare", 1), else_=0)).label("cross_compares"),
        )
        .filter(AnalyticsEvent.created_at >= since)
        .group_by(AnalyticsEvent.actor_type)
        .all()
    )

    breakdown = {
        "authenticated": {"visits": 0, "unique_visitors": 0, "analyses_generated": 0, "cross_compares": 0},
        "guest": {"visits": 0, "unique_visitors": 0, "analyses_generated": 0, "cross_compares": 0},
    }
    for r in rows:
        breakdown[r.actor_type] = {
            "visits": int(r.visits or 0),
            "unique_visitors": int(r.unique_visitors or 0),
            "analyses_generated": int(r.analyses_generated or 0),
            "cross_compares": int(r.cross_compares or 0),
        }

    total_visits = breakdown["authenticated"]["visits"] + breakdown["guest"]["visits"]
    total_analyses = breakdown["authenticated"]["analyses_generated"] + breakdown["guest"]["analyses_generated"]
    total_compares = breakdown["authenticated"]["cross_compares"] + breakdown["guest"]["cross_compares"]

    return {
        "window_days": days,
        "totals": {
            "visits": total_visits,
            "analyses_generated": total_analyses,
            "cross_compares": total_compares,
            "generation_rate": round((total_analyses + total_compares) / total_visits, 4) if total_visits else 0.0,
        },
        "by_actor": breakdown,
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
    request: Request,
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
        request=request,
        source_type="text",
        cache_identifier=text_hash,
        source_label=preview_label,
        extract_text_fn=lambda: req.content,
        target_language=req.target_language,
        length_format=req.length_format,
        reading_level=req.reading_level,
        lens=req.lens,
    )


@app.post("/api/summarize/url")
async def summarize_url(
    req: UrlSummarizeRequest,
    request: Request,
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
        request=request,
        source_type="url",
        cache_identifier=clean_url,
        source_label=clean_url,
        extract_text_fn=extract_url,
        target_language=req.target_language,
        length_format=req.length_format,
        reading_level=req.reading_level,
        lens=req.lens,
    )


@app.post("/api/summarize/file")
async def summarize_file(
    request: Request,
    file: UploadFile = File(...),
    target_language: str = Form("English"),
    length_format: str = Form("Short"),
    reading_level: str = Form("General Public"),
    lens: str = Form("quick_brief"),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    content = await file.read()
    file_hash = hashlib.sha256(content).hexdigest()
    filename = file.filename or "Uploaded File"
    is_audio = filename.lower().endswith(AUDIO_EXTENSIONS)

    async def extract_file():
        try:
            if is_audio:
                segments = await transcribe_audio_with_groq(
                    groq_client=groq_client,
                    file_tuple=(filename, content),
                )
                full_text, timestamps, chapters = group_timed_segments_into_paragraphs(segments)
                meta = {
                    "media_type": "podcast",
                    "episode_title": filename,
                    "timestamps": timestamps,
                    "chapters": chapters,
                }
                return full_text, meta
            return ContentExtractor.extract_from_file(filename, content)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"File parsing error: {str(e)}")

    return await get_or_create_summary(
        db=db,
        current_user=current_user,
        request=request,
        source_type="podcast" if is_audio else "file",
        cache_identifier=file_hash,
        source_label=filename,
        extract_text_fn=extract_file,
        target_language=target_language,
        length_format=length_format,
        reading_level=reading_level,
        lens=lens,
    )


@app.post("/api/summarize/youtube")
async def summarize_youtube(
    req: YouTubeSummarizeRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    clean_url = str(req.url).strip()
    video_id = extract_youtube_video_id(clean_url)
    if not video_id:
        raise HTTPException(status_code=400, detail="Invalid YouTube URL.")

    def extract_yt():
        try:
            if req.transcript_segments:
                segments = [seg.model_dump() for seg in req.transcript_segments]
                extractor_mode = "chrome_extension"
            else:
                segments = fetch_youtube_transcript_segments(video_id)
                extractor_mode = "server_api"

            full_text, timestamps, chapters = group_timed_segments_into_paragraphs(segments)
            meta = {
                "media_type": "youtube",
                "video_id": video_id,
                "source_url": f"https://www.youtube.com/watch?v={video_id}",
                "extractor": extractor_mode,
                "timestamps": timestamps,
                "chapters": chapters,
            }
            return full_text, meta
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    label = req.video_title or f"YouTube: https://youtu.be/{video_id}"
    return await get_or_create_summary(
        db=db,
        current_user=current_user,
        request=request,
        source_type="youtube",
        cache_identifier=video_id,
        source_label=label,
        extract_text_fn=extract_yt,
        target_language=req.target_language,
        length_format=req.length_format,
        reading_level=req.reading_level,
        lens=req.lens,
    )


@app.post("/api/summarize/podcast")
async def summarize_podcast(
    req: PodcastSummarizeRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    clean_url = str(req.url).strip()

    async def extract_podcast():
        try:
            audio_url, ep_title = await resolve_podcast_audio_url(clean_url)
            segments = await transcribe_audio_with_groq(
                groq_client=groq_client,
                audio_url=audio_url,
            )
            full_text, timestamps, chapters = group_timed_segments_into_paragraphs(segments)
            meta = {
                "media_type": "podcast",
                "audio_url": audio_url,
                "source_url": clean_url,
                "episode_title": ep_title,
                "timestamps": timestamps,
                "chapters": chapters,
            }
            return full_text, meta
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Podcast transcription failed: {str(e)}")

    return await get_or_create_summary(
        db=db,
        current_user=current_user,
        request=request,
        source_type="podcast",
        cache_identifier=clean_url,
        source_label=clean_url,
        extract_text_fn=extract_podcast,
        target_language=req.target_language,
        length_format=req.length_format,
        reading_level=req.reading_level,
        lens=req.lens,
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

    clean_answer = (answer or "").strip()
    if not clean_answer:
        raise HTTPException(
            status_code=502,
            detail="AI chat returned an empty response. Please retry.",
        )

    if current_user and req.history_id:
        history_row = db.query(UserHistory).filter(
            UserHistory.id == req.history_id,
            UserHistory.user_id == current_user.id,
        ).first()
        if history_row:
            db.add(ChatMessage(history_id=history_row.id, role="user", content=req.question.strip()))
            db.add(ChatMessage(history_id=history_row.id, role="ai", content=clean_answer))
            db.commit()

    return {"answer": clean_answer}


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
    no_citations = re.sub(r"\[P\d+(?:\s*,\s*P?\d+)*\]", "", request.text)
    clean_text = no_citations.replace("#", "").replace("*", "").replace("`", "").strip()
    if not clean_text:
        raise HTTPException(status_code=400, detail="Text cannot be empty")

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


# --- Phase 5: Multi-History Compare & Cross-Document Synthesis ---
def _load_user_history_docs(db: Session, user_id: int, history_ids: List[int]) -> List[dict]:
    rows = (
        db.query(UserHistory)
        .options(joinedload(UserHistory.summary))
        .filter(UserHistory.user_id == user_id, UserHistory.id.in_(history_ids))
        .all()
    )
    row_map = {r.id: r for r in rows}
    ordered = [row_map[hid] for hid in history_ids if hid in row_map]
    if len(ordered) < 2:
        raise HTTPException(status_code=400, detail="Select 2 to 5 valid saved items from your history.")
    return [
        {
            "history_id": r.id,
            "source_type": r.summary.source_type,
            "source_label": r.summary.source_label,
            "lens": r.summary.lens or "quick_brief",
            "summary_data": r.summary.summary_json,
            "full_text": r.summary.full_text,
        }
        for r in ordered
    ]


@app.post("/api/workspace/compare")
async def compare_history_items(
    req: CompareRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    docs = _load_user_history_docs(db, current_user.id, req.history_ids)
    try:
        result = await SynthesisService.compare_documents(docs, target_language=req.target_language)
        try:
            record_analytics_event(
                db,
                event_type="cross_compare",
                current_user=current_user,
                visitor_id=_visitor_id_from_request(request),
                doc_count=len(req.history_ids),
            )
        except Exception as analytics_err:
            print(f"[Analytics] Failed to record cross_compare: {analytics_err}")
        return result
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Synthesis failed: {str(e)}")


@app.post("/api/workspace/compare/chat")
async def compare_history_chat(
    req: CompareChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")
    docs = _load_user_history_docs(db, current_user.id, req.history_ids)
    try:
        answer = await SynthesisService.chat_across_documents(
            docs, req.question.strip(), target_language=req.language
        )
        clean_answer = (answer or "").strip()
        if not clean_answer:
            raise HTTPException(
                status_code=502,
                detail="Cross-document chat returned an empty response. Please retry.",
            )
        return {"answer": clean_answer}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Cross-document Q&A failed: {str(e)}")


# --- Phase 5: Public Share Links & OG Rich Preview Crawler Endpoint ---
@app.post("/api/share/create")
def create_share_link(
    req: CreateShareLinkRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    cache_row: Optional[SummaryCache] = None
    if req.history_id and current_user:
        hist = (
            db.query(UserHistory)
            .options(joinedload(UserHistory.summary))
            .filter(UserHistory.id == req.history_id, UserHistory.user_id == current_user.id)
            .first()
        )
        if hist:
            cache_row = hist.summary

    if cache_row is None:
        if not req.summary_data:
            raise HTTPException(status_code=400, detail="No summary data available to share.")
        slug = secrets.token_urlsafe(8)
        cache_row = SummaryCache(
            cache_key=hashlib.sha256(f"share|{slug}".encode("utf-8")).hexdigest(),
            share_slug=slug,
            source_type=req.source_type,
            source_label=req.source_label[:500],
            target_language=req.target_language,
            length_format=req.length_format,
            reading_level=req.reading_level,
            lens=normalize_lens(req.lens),
            source_meta=req.source_meta,
            full_text="",
            summary_json=req.summary_data,
        )
        db.add(cache_row)
        db.commit()
        db.refresh(cache_row)
    elif not cache_row.share_slug:
        cache_row.share_slug = secrets.token_urlsafe(8)
        db.commit()
        db.refresh(cache_row)

    return {"slug": cache_row.share_slug}


@app.get("/api/share/{slug}")
def get_shared_summary(slug: str, db: Session = Depends(get_db)):
    row = db.query(SummaryCache).filter(SummaryCache.share_slug == slug).first()
    if not row:
        raise HTTPException(status_code=404, detail="Shared analysis not found.")
    return {
        "slug": row.share_slug,
        "source_type": row.source_type,
        "source_label": row.source_label,
        "language": row.target_language,
        "length": row.length_format,
        "reading_level": row.reading_level,
        "lens": row.lens or "quick_brief",
        "source_meta": row.source_meta,
        "full_text": row.full_text,
        "summary_data": row.summary_json,
        "created_at": row.created_at.isoformat(),
    }


@app.get("/s/{slug}", response_class=HTMLResponse)
def render_og_share_preview(slug: str, request: Request, db: Session = Depends(get_db)):
    """Serves Open Graph meta tags for Slack/WhatsApp/LinkedIn unfurls and redirects browsers to /?s=<slug>."""
    row = db.query(SummaryCache).filter(SummaryCache.share_slug == slug).first()

    host = (request.url.hostname or "").lower()
    if host in ("127.0.0.1", "localhost"):
        frontend_url = os.getenv("DEV_FRONTEND_URL", "http://localhost:5173").rstrip("/")
    else:
        frontend_url = os.getenv("FRONTEND_URL", "https://article-intelligence-seven.vercel.app").rstrip("/")

    app_target = f"{frontend_url}/?s={html.escape(slug)}"

    if not row:
        return HTMLResponse(
            content=f'<html><head><meta http-equiv="refresh" content="0;url={frontend_url}" /></head></html>',
            status_code=404,
        )

    sdata = row.summary_json or {}
    title = html.escape(f"{row.source_label[:90]} — Article Intelligence")
    raw_desc = (sdata.get("summary") or "").replace("#", "").replace("*", "").strip()
    desc = html.escape((raw_desc[:200] + "...") if len(raw_desc) > 200 else raw_desc)

    return HTMLResponse(
        content=f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>{title}</title>
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="Article Intelligence" />
  <meta property="og:title" content="{title}" />
  <meta property="og:description" content="{desc}" />
  <meta property="og:url" content="{app_target}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="{title}" />
  <meta name="twitter:description" content="{desc}" />
  <meta http-equiv="refresh" content="0;url={app_target}" />
</head>
<body>
  <p>Redirecting to <a href="{app_target}">{title}</a>...</p>
  <script>window.location.replace({json.dumps(app_target)});</script>
</body>
</html>"""
    )


# --- Phase 5: Saved Webhooks & One-Click Slack / Discord / Teams Push ---
@app.get("/api/integrations")
def list_integrations(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rows = (
        db.query(UserIntegration)
        .filter(UserIntegration.user_id == current_user.id)
        .order_by(UserIntegration.created_at.desc())
        .all()
    )
    return [
        {
            "id": r.id,
            "provider": r.provider,
            "label": r.label,
            "webhook_url_masked": f"...{r.webhook_url[-14:]}" if len(r.webhook_url) > 16 else "Configured",
        }
        for r in rows
    ]


@app.post("/api/integrations")
def create_integration(
    req: CreateIntegrationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = UserIntegration(
        user_id=current_user.id,
        provider=req.provider,
        label=req.label.strip()[:100],
        webhook_url=str(req.webhook_url).strip(),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": row.id, "provider": row.provider, "label": row.label}


@app.delete("/api/integrations/{integration_id}")
def delete_integration(
    integration_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = (
        db.query(UserIntegration)
        .filter(UserIntegration.id == integration_id, UserIntegration.user_id == current_user.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Integration not found.")
    db.delete(row)
    db.commit()
    return {"status": "deleted"}


@app.post("/api/share/webhook")
async def push_to_webhook(
    req: PushWebhookRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    target_provider = req.provider
    target_url = str(req.webhook_url).strip() if req.webhook_url else ""

    if req.integration_id:
        if not current_user:
            raise HTTPException(status_code=401, detail="Sign in to use saved integrations.")
        saved = (
            db.query(UserIntegration)
            .filter(UserIntegration.id == req.integration_id, UserIntegration.user_id == current_user.id)
            .first()
        )
        if not saved:
            raise HTTPException(status_code=404, detail="Saved integration not found.")
        target_provider = saved.provider
        target_url = saved.webhook_url

    if not target_provider or not target_url:
        raise HTTPException(status_code=400, detail="Provide either an integration_id or provider + webhook_url.")

    try:
        await send_webhook(
            provider=target_provider,
            webhook_url=target_url,
            title=req.title,
            summary_data=req.summary_data,
            share_url=req.share_url,
        )
        return {"status": "sent", "provider": target_provider}
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Webhook delivery failed: {str(e)}")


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
            "lens": row.summary.lens or "quick_brief",
            "source_meta": row.summary.source_meta,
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