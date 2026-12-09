"""Shapes of the data going in and out of the API (like DRF serializers)."""

import uuid

from pydantic import BaseModel, ConfigDict, Field, field_validator


class ProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    role: str
    full_name: str
    email: str
    phone: str
    country: str | None = None
    interests: list = []
    province: str | None = None
    community: str | None = None
    offerings: list = []
    languages: str | None = None
    verification_status: str | None = None


class ProfileUpdate(BaseModel):
    """Fields a user may change themselves. Role and verification are not here on purpose."""

    full_name: str | None = None
    phone: str | None = None
    country: str | None = None
    interests: list[str] | None = None
    province: str | None = None
    community: str | None = None
    offerings: list[str] | None = None
    languages: str | None = None


CATEGORIES = ["Food", "Crafts", "History", "Music", "Nature", "Homestay", "Language", "Tour"]


class ExperienceIn(BaseModel):
    """What a host fills in when adding or editing an experience."""

    title: str = Field(min_length=3, max_length=120)
    description: str = Field(default="", max_length=2000)
    category: str
    price: int = Field(ge=0, le=100000)
    duration_minutes: int = Field(default=60, ge=15, le=1440)
    max_guests: int = Field(default=6, ge=1, le=100)
    image_url: str | None = Field(default=None, max_length=500)
    vr_url: str | None = Field(default=None, max_length=500)

    @field_validator("category")
    @classmethod
    def known_category(cls, value: str) -> str:
        if value not in CATEGORIES:
            raise ValueError(f"Category must be one of: {', '.join(CATEGORIES)}")
        return value


class StatusIn(BaseModel):
    status: str = Field(pattern="^(draft|live)$")


class HostSummary(BaseModel):
    """The host details visitors see on an experience. No contact details on purpose."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    community: str | None = None
    province: str | None = None
    verification_status: str | None = None


class ExperienceOut(ExperienceIn):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    status: str
    host: HostSummary