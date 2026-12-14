from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey,Index, JSON
from sqlalchemy.orm import relationship
from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    history = relationship("UserHistory", back_populates="user", cascade="all, delete-orphan")


class SummaryCache(Base):
    __tablename__ = "summary_cache"

    id = Column(Integer, primary_key=True, index=True)
    cache_key = Column(String(64), unique=True, index=True, nullable=False)  # SHA-256 hash
    share_slug = Column(String(32), unique=True, index=True, nullable=True)
    source_type = Column(String(20), nullable=False)  # 'url', 'text', 'file'
    source_label = Column(String(500), nullable=False)  # URL, filename, or text snippet
    target_language = Column(String(50), nullable=False)
    length_format = Column(String(50), nullable=False)
    reading_level = Column(String(50), nullable=False)
    lens = Column(String(50), nullable=False, default="quick_brief", server_default="quick_brief")
    source_meta = Column(JSON, nullable=True)  # Stores {media_type, video_id, audio_url, timestamps, chunked}
    full_text = Column(Text, nullable=False)
    summary_json = Column(JSON, nullable=False)  # Stores parsed {summary, sentiment, tone, key_terms}
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

class UserIntegration(Base):
    __tablename__ = "user_integrations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    provider = Column(String(30), nullable=False)  # 'slack' | 'discord' | 'teams' | 'webhook'
    label = Column(String(100), nullable=False)
    webhook_url = Column(String(1000), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

class UserHistory(Base):
    __tablename__ = "user_history"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    cache_id = Column(Integer, ForeignKey("summary_cache.id", ondelete="CASCADE"), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="history")
    summary = relationship("SummaryCache")
    messages = relationship(
        "ChatMessage",
        back_populates="history",
        cascade="all, delete-orphan",
        order_by="ChatMessage.created_at",
    )


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)
    history_id = Column(Integer, ForeignKey("user_history.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String(16), nullable=False)  # 'user' or 'ai'
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    history = relationship("UserHistory", back_populates="messages")



class AnalyticsEvent(Base):
    __tablename__ = "analytics_events"

    id = Column(Integer, primary_key=True, index=True)
    event_type = Column(String(32), nullable=False)        # page_visit | analysis_generated | cross_compare
    actor_type = Column(String(16), nullable=False)        # authenticated | guest
    user_id = Column(Integer, nullable=True, index=True)   # Set when JWT is valid
    visitor_id = Column(String(64), nullable=False, index=True)
    lens = Column(String(40), nullable=True)
    source_type = Column(String(24), nullable=True)
    doc_count = Column(Integer, nullable=True)
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        index=True,
    )

    __table_args__ = (
        Index("ix_analytics_type_actor_time", "event_type", "actor_type", "created_at"),
    )