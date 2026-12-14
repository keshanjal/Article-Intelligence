import os
from datetime import datetime, timedelta, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import case, func
from sqlalchemy.orm import Session

from database import get_db
from models import AnalyticsEvent, User
from auth import decode_access_token  # adjust import to match your auth helper

router = APIRouter(prefix="/api/analytics", tags=["analytics"])

ANALYTICS_ADMIN_KEY = os.getenv("ANALYTICS_ADMIN_KEY", "")


class AnalyticsEventIn(BaseModel):
    event_type: Literal["page_visit", "analysis_generated", "cross_compare"]
    visitor_id: str = Field(..., min_length=4, max_length=64)
    lens: Optional[str] = None
    source_type: Optional[str] = None
    doc_count: Optional[int] = None


def resolve_actor(request: Request, db: Session) -> tuple[str, Optional[int]]:
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header.removeprefix("Bearer ").strip()
        user_id = decode_access_token(token)  # returns int/str id or None
        if user_id is not None:
            user = db.query(User).filter(User.id == int(user_id)).first()
            if user:
                return "authenticated", user.id
    return "guest", None


def record_analytics_event(
    db: Session,
    *,
    event_type: str,
    actor_type: str,
    user_id: Optional[int],
    visitor_id: str,
    lens: Optional[str] = None,
    source_type: Optional[str] = None,
    doc_count: Optional[int] = None,
) -> None:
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


@router.post("/event", status_code=202)
def ingest_event(payload: AnalyticsEventIn, request: Request, db: Session = Depends(get_db)):
    actor_type, user_id = resolve_actor(request, db)
    record_analytics_event(
        db,
        event_type=payload.event_type,
        actor_type=actor_type,
        user_id=user_id,
        visitor_id=payload.visitor_id,
        lens=payload.lens,
        source_type=payload.source_type,
        doc_count=payload.doc_count,
    )
    return {"ok": True, "actor_type": actor_type}


@router.get("/summary")
def get_summary(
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
            func.count(func.distinct(case((AnalyticsEvent.event_type == "page_visit", AnalyticsEvent.visitor_id)))).label("unique_visitors"),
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