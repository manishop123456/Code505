"""SQLAlchemy 2.0 typed models. UUID primary keys, created_at everywhere, indexes on foreign keys and created_at."""
import uuid
from datetime import datetime, timezone
from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, String, Text, Uuid
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def _now() -> datetime: return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class _Row:
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, index=True)


class User(_Row, Base):
    __tablename__ = "users"
    device_id: Mapped[str] = mapped_column(String(64), unique=True)
    display_name: Mapped[str | None] = mapped_column(String(80))
    lang: Mapped[str] = mapped_column(String(4), default="en")


class Scan(_Row, Base):            # id == the API's scan_id
    __tablename__ = "scans"
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    category: Mapped[str] = mapped_column(String(20))
    confidence: Mapped[float] = mapped_column(Float)
    top3: Mapped[list] = mapped_column(JSON)
    needs_clarification: Mapped[bool] = mapped_column(Boolean, default=False)
    threshold_applied: Mapped[bool] = mapped_column(Boolean, default=False)  # clarification was caused by the NON_RECYCLABLE threshold
    item_name: Mapped[str | None] = mapped_column(String(100))
    model_version: Mapped[str] = mapped_column(String(80))
    image_path: Mapped[str | None] = mapped_column(String(300))            # null once pruned
    resolved_category: Mapped[str | None] = mapped_column(String(20))      # set when the clarification dialogue resolves
    is_seed: Mapped[bool] = mapped_column(Boolean, default=False, index=True)


class Disposal(_Row, Base):
    __tablename__ = "disposals"
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    scan_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("scans.id"), index=True)
    category: Mapped[str] = mapped_column(String(20))
    item_name: Mapped[str | None] = mapped_column(String(100))
    rule_id: Mapped[str | None] = mapped_column(String(60))
    bin: Mapped[str | None] = mapped_column(String(20))
    special_care: Mapped[bool] = mapped_column(Boolean, default=False)
    is_seed: Mapped[bool] = mapped_column(Boolean, default=False, index=True)


class ChatSession(_Row, Base):
    __tablename__ = "chat_sessions"
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    scan_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("scans.id"), index=True)
    state: Mapped[dict] = mapped_column(JSON, default=dict)                # clarification dialogue state
    is_seed: Mapped[bool] = mapped_column(Boolean, default=False)


class ChatMessage(_Row, Base):
    __tablename__ = "chat_messages"
    session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("chat_sessions.id"), index=True)
    role: Mapped[str] = mapped_column(String(12))                          # user | assistant
    text: Mapped[str] = mapped_column(Text)
    chips: Mapped[list] = mapped_column(JSON, default=list)
    provider: Mapped[str | None] = mapped_column(String(20))


class Feedback(_Row, Base):
    __tablename__ = "feedback"
    scan_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("scans.id"), index=True)  # null for rows migrated from the legacy DB
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    predicted_category: Mapped[str | None] = mapped_column(String(20))
    correct_category: Mapped[str] = mapped_column(String(20))
    image_path: Mapped[str | None] = mapped_column(String(300))
    is_seed: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
