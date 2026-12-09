import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Profile(Base):
    """One row per user. The id is the same as the Supabase login user's id."""

    __tablename__ = "profiles"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True)
    role: Mapped[str] = mapped_column(String(20))  # "visitor" or "host"
    full_name: Mapped[str] = mapped_column(String(120), default="")
    email: Mapped[str] = mapped_column(String(255), default="")
    phone: Mapped[str] = mapped_column(String(30), default="")

    # Visitors
    country: Mapped[str | None] = mapped_column(String(80), nullable=True)
    interests: Mapped[list] = mapped_column(JSONB, default=list)

    # Hosts
    province: Mapped[str | None] = mapped_column(String(40), nullable=True)
    community: Mapped[str | None] = mapped_column(String(120), nullable=True)
    offerings: Mapped[list] = mapped_column(JSONB, default=list)
    languages: Mapped[str | None] = mapped_column(String(200), nullable=True)
    verification_status: Mapped[str | None] = mapped_column(String(20), nullable=True)  # pending, verified, rejected

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class Experience(Base):
    """Something a host offers visitors, like a cooking class or a heritage walk."""

    __tablename__ = "experiences"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    host_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), index=True
    )
    title: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text, default="")
    category: Mapped[str] = mapped_column(String(40))
    price: Mapped[int] = mapped_column(Integer)  # in Rand, whole numbers
    duration_minutes: Mapped[int] = mapped_column(Integer, default=60)
    max_guests: Mapped[int] = mapped_column(Integer, default=6)
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    vr_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    status: Mapped[str] = mapped_column(String(10), default="draft")  # draft or live

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    host: Mapped["Profile"] = relationship(lazy="joined")