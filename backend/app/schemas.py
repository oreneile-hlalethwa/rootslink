"""Shapes of the data going in and out of the API (like DRF serializers)."""

import uuid
from datetime import datetime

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
    pay_code: str | None = None
    premium_until: datetime | None = None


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



# ---------- Wallet and payments ----------

class CardIn(BaseModel):
    """Card details typed in the app. Only brand and last 4 digits are saved."""

    holder: str = Field(min_length=2, max_length=80)
    number: str = Field(min_length=12, max_length=23)
    exp_month: int = Field(ge=1, le=12)
    exp_year: int = Field(ge=2024, le=2100)
    cvv: str = Field(pattern=r"^[0-9]{3,4}$")


class CardOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    brand: str
    last4: str
    holder: str
    exp_month: int
    exp_year: int


class TransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    kind: str
    source: str
    amount_cents: int
    fee_cents: int
    title: str
    detail: str
    reference: str
    created_at: datetime


class WalletOut(BaseModel):
    balance_cents: int
    pay_code: str | None = None
    premium_until: datetime | None = None
    cards: list[CardOut]
    transactions: list[TransactionOut]


class TopUpIn(BaseModel):
    card_id: uuid.UUID
    amount_cents: int = Field(ge=1000, le=1_000_000)  # R10 to R10 000


class WithdrawIn(BaseModel):
    amount_cents: int = Field(ge=1000, le=10_000_000)


class PayIn(BaseModel):
    code: str = Field(min_length=4, max_length=12)
    amount_cents: int = Field(ge=100, le=1_000_000)  # R1 to R10 000
    note: str = Field(default="", max_length=120)


class SubscribeIn(BaseModel):
    method: str = Field(pattern="^(card|wallet)$")
    card_id: uuid.UUID | None = None


class PayeeOut(BaseModel):
    code: str
    full_name: str
    community: str | None = None
    province: str | None = None
    verified: bool


class StatementOut(BaseModel):
    month: str
    money_in_cents: int
    fees_cents: int
    money_out_cents: int
    withdrawals_cents: int
    net_cents: int
    count: int
    transactions: list[TransactionOut]


class PayRequestIn(BaseModel):
    amount_cents: int = Field(ge=100, le=1_000_000)  # R1 to R10 000
    note: str = Field(default="", max_length=120)


class PayRequestOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    amount_cents: int
    note: str
    status: str  # pending, paid, declined, cancelled, expired
    paid_by_name: str | None = None
    reference: str | None = None
    created_at: datetime
    host: PayeeOut | None = None