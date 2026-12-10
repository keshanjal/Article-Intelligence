import re
import xml.etree.ElementTree as ET
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import parse_qs, urlparse

import httpx
from groq import AsyncGroq

AUDIO_EXTENSIONS = (".mp3", ".mp4", ".mpeg", ".mpga", ".m4a", ".wav", ".webm", ".ogg", ".flac")
SEGMENT_WINDOW_SECONDS = 45.0  # Group short subtitle/Whisper cues into ~45s readable paragraphs


def format_seconds_mmss(seconds: float) -> str:
    total = max(0, int(round(seconds or 0)))
    hrs, rem = divmod(total, 3600)
    mins, secs = divmod(rem, 60)
    if hrs > 0:
        return f"{hrs}:{mins:02d}:{secs:02d}"
    return f"{mins:02d}:{secs:02d}"


def extract_youtube_video_id(url: str) -> Optional[str]:
    """Extract 11-char YouTube video ID from watch, youtu.be, shorts, live, or embed URLs."""
    try:
        parsed = urlparse(url.strip())
    except Exception:
        return None

    host = (parsed.netloc or "").lower().replace("www.", "")
    path_parts = [p for p in parsed.path.split("/") if p]

    if host == "youtu.be" and path_parts:
        candidate = path_parts[0]
    elif host in ("youtube.com", "m.youtube.com", "music.youtube.com"):
        if parsed.path == "/watch":
            candidate = parse_qs(parsed.query).get("v", [None])[0]
        elif len(path_parts) >= 2 and path_parts[0] in ("shorts", "embed", "live", "v"):
            candidate = path_parts[1]
        else:
            candidate = None
    else:
        return None

    if candidate and re.match(r"^[A-Za-z0-9_-]{11}$", candidate):
        return candidate
    return None


def is_youtube_url(url: str) -> bool:
    return extract_youtube_video_id(url) is not None


def group_timed_segments_into_paragraphs(
    segments: List[Dict[str, Any]],
    window_seconds: float = SEGMENT_WINDOW_SECONDS,
) -> Tuple[str, Dict[str, int], List[Dict[str, Any]]]:
    """
    Merge fine-grained timed segments [{'text', 'start'}] into clean paragraphs.
    Returns:
      - full_text (paragraphs separated by blank lines so index_paragraphs stays 1:1)
      - timestamps map: {'1': 0, '2': 47, ...} keyed by 1-based paragraph ID
      - chapters list: [{'paragraph_id': 1, 'start_sec': 0, 'label': '00:00', 'preview': '...'}]
    """
    paragraphs_text: List[str] = []
    timestamps: Dict[str, int] = {}
    chapters: List[Dict[str, Any]] = []

    buf_texts: List[str] = []
    buf_start: Optional[float] = None

    def flush():
        nonlocal buf_texts, buf_start
        merged = re.sub(r"\s+", " ", " ".join(buf_texts)).strip()
        if merged:
            pid = len(paragraphs_text) + 1
            start_int = max(0, int(round(buf_start or 0)))
            paragraphs_text.append(merged)
            timestamps[str(pid)] = start_int
            chapters.append({
                "paragraph_id": pid,
                "start_sec": start_int,
                "label": format_seconds_mmss(start_int),
                "preview": merged[:90] + ("..." if len(merged) > 90 else ""),
            })
        buf_texts = []
        buf_start = None

    for seg in segments:
        raw_txt = re.sub(r"\s+", " ", str(seg.get("text") or "")).strip()
        if not raw_txt:
            continue
        start_sec = float(seg.get("start") or 0.0)
        if buf_start is None:
            buf_start = start_sec

        # Start a new paragraph every ~45 seconds or ~900 chars
        if buf_texts and ((start_sec - buf_start) >= window_seconds or sum(len(t) for t in buf_texts) > 900):
            flush()
            buf_start = start_sec

        buf_texts.append(raw_txt)

    flush()
    return "\n\n".join(paragraphs_text), timestamps, chapters


def fetch_youtube_transcript_segments(video_id: str) -> List[Dict[str, Any]]:
    """Fetch YouTube transcript segments using youtube-transcript-api (v1.x + legacy fallback)."""
    from youtube_transcript_api import YouTubeTranscriptApi

    api = YouTubeTranscriptApi()
    try:
        # youtube-transcript-api v1.x API
        if hasattr(api, "fetch"):
            try:
                fetched = api.fetch(video_id, languages=("en", "en-US", "en-GB", "hi"))
            except Exception:
                # Fall back to whatever language transcript exists on the video
                transcript_list = api.list(video_id)
                first_transcript = next(iter(transcript_list), None)
                if not first_transcript:
                    raise RuntimeError("No captions available for this video.")
                fetched = first_transcript.fetch()

            raw_items = fetched.to_raw_data() if hasattr(fetched, "to_raw_data") else [
                {"text": getattr(s, "text", ""), "start": getattr(s, "start", 0.0)}
                for s in fetched
            ]
            return raw_items

        # Legacy 0.6.x fallback
        return YouTubeTranscriptApi.get_transcript(video_id, languages=["en", "hi"])
    except Exception as exc:
        msg = str(exc)
        if any(k in msg.lower() for k in ("ip", "blocked", "429", "too many requests", "requestblocked")):
            raise RuntimeError(
                "YouTube temporarily blocked cloud server IP access. "
                "Open the video in Chrome and use the Article Intelligence Extension's 'Current Tab' button to extract captions directly from your browser."
            )
        raise RuntimeError(f"Could not fetch YouTube transcript: {msg}")


async def resolve_podcast_audio_url(url: str) -> Tuple[str, str]:
    """
    Accept either a direct audio URL (.mp3, .m4a, etc.) or a Podcast RSS XML feed URL.
    Returns (direct_audio_url, display_title).
    """
    clean_url = url.strip()
    parsed = urlparse(clean_url)
    lower_path = (parsed.path or "").lower()

    if any(lower_path.endswith(ext) for ext in AUDIO_EXTENSIONS):
        filename = parsed.path.split("/")[-1] or "Podcast Audio"
        return clean_url, filename

    async with httpx.AsyncClient(follow_redirects=True, timeout=20.0) as http:
        # Check headers first so we never download a huge MP3 into memory just to inspect it
        try:
            head = await http.head(clean_url)
            ctype = (head.headers.get("content-type") or "").lower()
            if ctype.startswith("audio/") or ctype.startswith("video/"):
                return str(head.url), parsed.path.split("/")[-1] or "Podcast Audio"
        except Exception:
            pass

        # Otherwise fetch XML/RSS feed and extract the latest episode enclosure
        resp = await http.get(clean_url)
        resp.raise_for_status()
        ctype = (resp.headers.get("content-type") or "").lower()
        if ctype.startswith("audio/") or ctype.startswith("video/"):
            return str(resp.url), parsed.path.split("/")[-1] or "Podcast Audio"

        try:
            root = ET.fromstring(resp.text)
        except ET.ParseError:
            raise RuntimeError(
                "URL is neither a direct audio file (.mp3/.m4a/.wav) nor a valid Podcast RSS XML feed."
            )

        item = root.find(".//item")
        if item is not None:
            enclosure = item.find("enclosure")
            ep_title = (item.findtext("title") or "").strip()
            if enclosure is not None and enclosure.attrib.get("url"):
                return enclosure.attrib["url"].strip(), ep_title or "Latest Podcast Episode"

        raise RuntimeError("No playable audio <enclosure> found in this RSS feed.")


async def transcribe_audio_with_groq(
    *,
    groq_client: AsyncGroq,
    audio_url: Optional[str] = None,
    file_tuple: Optional[Tuple[str, bytes]] = None,
    model: str = "whisper-large-v3-turbo",
) -> List[Dict[str, Any]]:
    """Transcribe a podcast/audio URL or uploaded audio file via Groq Whisper with segment timestamps."""
    kwargs: Dict[str, Any] = {
        "model": model,
        "response_format": "verbose_json",
        "timestamp_granularities": ["segment"],
        "temperature": 0.0,
    }
    if audio_url:
        kwargs["url"] = audio_url
    elif file_tuple:
        kwargs["file"] = file_tuple
    else:
        raise ValueError("Either audio_url or file_tuple must be provided.")

    transcription = await groq_client.audio.transcriptions.create(**kwargs)

    # Extract segment list safely across Groq SDK response types
    data = transcription.model_dump() if hasattr(transcription, "model_dump") else {}
    raw_segments = data.get("segments") or getattr(transcription, "segments", None) or []

    segments: List[Dict[str, Any]] = []
    for seg in raw_segments:
        if isinstance(seg, dict):
            segments.append({"text": seg.get("text", ""), "start": float(seg.get("start", 0.0))})
        else:
            segments.append({"text": getattr(seg, "text", ""), "start": float(getattr(seg, "start", 0.0))})

    if not segments:
        full_txt = data.get("text") or getattr(transcription, "text", "") or ""
        if full_txt.strip():
            segments = [{"text": full_txt.strip(), "start": 0.0}]

    if not segments:
        raise RuntimeError("Groq Whisper returned an empty transcript for this audio.")

    return segments