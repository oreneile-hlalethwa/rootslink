"""Shapes of the data going in and out of the API (like DRF serializers)."""

import uuid
import re
from datetime import date, datetime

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
    avatar_url: str | None = None
    bio: str = ""
    community_story: str = ""
    community_photos: list = []


class ProfileUpdate(BaseModel):
    """Fields a user may change themselves. Role and verification are not here on purpose."""

    full_name: str | None = Field(default=None, max_length=120)
    phone: str | None = Field(default=None, max_length=30)
    country: str | None = Field(default=None, max_length=80)
    interests: list[str] | None = Field(default=None, max_length=12)
    province: str | None = Field(default=None, max_length=40)
    community: str | None = Field(default=None, max_length=120)
    offerings: list[str] | None = Field(default=None, max_length=12)
    languages: str | None = Field(default=None, max_length=200)
    avatar_url: str | None = Field(default=None, max_length=500)
    bio: str | None = Field(default=None, max_length=300)

    @field_validator("full_name")
    @classmethod
    def name_not_empty(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = " ".join(v.split())
        if len(v) < 2:
            raise ValueError("Enter your name")
        return v

    @field_validator("phone", "country", "province", "community", "languages", "bio")
    @classmethod
    def trim(cls, v: str | None) -> str | None:
        return v.strip() if isinstance(v, str) else v

    @field_validator("interests", "offerings")
    @classmethod
    def short_tags(cls, v: list[str] | None) -> list[str] | None:
        if v is None:
            return v
        clean = []
        for tag in v:
            tag = tag.strip()
            if not tag or len(tag) > 40:
                raise ValueError("Each tag must be 1 to 40 characters")
            if tag not in clean:
                clean.append(tag)
        return clean


# ---------- Payout details ----------

# Universal branch codes, so hosts don't have to look theirs up
BANKS = {
    "Absa": "632005",
    "African Bank": "430000",
    "Bank Zero": "888000",
    "Capitec": "470010",
    "Discovery Bank": "679000",
    "FNB": "250655",
    "Investec": "580105",
    "Nedbank": "198765",
    "Old Mutual": "462005",
    "Standard Bank": "051001",
    "TymeBank": "678910",
}


class PayoutIn(BaseModel):
    bank: str
    holder: str = Field(min_length=2, max_length=120)
    account_type: str = Field(pattern="^(cheque|savings)$")
    account_number: str

    @field_validator("bank")
    @classmethod
    def known_bank(cls, v: str) -> str:
        if v not in BANKS:
            raise ValueError("Choose your bank from the list")
        return v

    @field_validator("holder")
    @classmethod
    def clean_holder(cls, v: str) -> str:
        return " ".join(v.split())

    @field_validator("account_number")
    @classmethod
    def digits_only(cls, v: str) -> str:
        v = re.sub(r"[\s-]", "", v)
        if not re.fullmatch(r"[0-9]{6,16}", v):
            raise ValueError("Account number must be 6 to 16 digits")
        return v


class PayoutOut(BaseModel):
    bank: str
    holder: str
    account_type: str
    last4: str
    branch_code: str
    updated_at: datetime | None = None


CATEGORIES = ["Food", "Crafts", "History", "Music", "Nature", "Homestay", "Language", "Tour"]


class ExperienceIn(BaseModel):
    """What a host fills in when adding or editing an experience."""

    title: str = Field(min_length=3, max_length=120)
    description: str = Field(default="", max_length=2000)
    category: str
    kind: str = Field(default="visit", pattern="^(visit|online)$")
    price: int = Field(ge=0, le=100000)
    duration_minutes: int = Field(default=60, ge=15, le=1440)
    max_guests: int = Field(default=6, ge=1, le=100)
    image_url: str | None = Field(default=None, max_length=500)
    vr_url: str | None = Field(default=None, max_length=500)
    photos: list[str] = Field(default=[], max_length=10)
    weekdays: list[int] = Field(default=[0, 1, 2, 3, 4, 5, 6], min_length=1, max_length=7)
    slot_times: list[str] = Field(default=["09:00"], min_length=1, max_length=8)

    @field_validator("weekdays")
    @classmethod
    def valid_days(cls, value: list[int]) -> list[int]:
        if any(d < 0 or d > 6 for d in value):
            raise ValueError("Days must be 0 (Monday) to 6 (Sunday)")
        return sorted(set(value))

    @field_validator("slot_times")
    @classmethod
    def valid_times(cls, value: list[str]) -> list[str]:
        for t in value:
            if not re.fullmatch(r"([01][0-9]|2[0-3]):[0-5][0-9]", t):
                raise ValueError("Times must look like 09:00")
        return sorted(set(value))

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
    avatar_url: str | None = None
    community_story: str = ""
    community_photos: list = []


class ExperienceOut(ExperienceIn):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    status: str
    host: HostSummary
    created_at: datetime | None = None
    story: dict | None = None
    rating: float | None = None
    rating_count: int = 0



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



# ---------- Uploads and social ----------

class UploadSignIn(BaseModel):
    kind: str = Field(pattern="^(post|avatar|experience|audio)$")


class UploadSignOut(BaseModel):
    cloud_name: str
    api_key: str
    timestamp: int
    folder: str
    signature: str


class Mention(BaseModel):
    id: uuid.UUID
    name: str = Field(max_length=120)


class UserSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    role: str
    avatar_url: str | None = None
    community: str | None = None
    province: str | None = None
    verification_status: str | None = None


class ExperienceLink(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    price: int
    category: str
    status: str


class PostIn(BaseModel):
    caption: str = Field(default="", max_length=2200)
    media_url: str = Field(max_length=500)
    media_type: str = Field(pattern="^(image|video)$")
    experience_id: uuid.UUID | None = None
    mentions: list[Mention] = Field(default=[], max_length=20)


class PostOut(BaseModel):
    id: uuid.UUID
    author: UserSummary
    caption: str
    mentions: list
    media_url: str
    media_type: str
    experience: ExperienceLink | None = None
    like_count: int
    comment_count: int
    liked_by_me: bool
    created_at: datetime


class CommentIn(BaseModel):
    body: str = Field(min_length=1, max_length=1000)
    mentions: list[Mention] = Field(default=[], max_length=20)


class CommentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    author: UserSummary
    body: str
    mentions: list
    created_at: datetime


class ShareIn(BaseModel):
    to_user_ids: list[uuid.UUID] = Field(min_length=1, max_length=20)


class ShareOut(BaseModel):
    id: uuid.UUID
    sender: UserSummary
    post: PostOut
    seen: bool
    created_at: datetime


# ---------- Messages and notifications ----------

class PostPreview(BaseModel):
    id: uuid.UUID
    media_url: str
    media_type: str
    caption: str
    author_name: str
    author_verified: bool


class ExperiencePreview(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    price: int
    category: str


class MessageIn(BaseModel):
    body: str = Field(default="", max_length=2000)
    post_id: uuid.UUID | None = None
    experience_id: uuid.UUID | None = None


class MessageOut(BaseModel):
    id: uuid.UUID
    sender_id: uuid.UUID
    deleted: bool = False
    body: str
    post: PostPreview | None = None
    experience: ExperiencePreview | None = None
    created_at: datetime


class ChatSummary(BaseModel):
    other: UserSummary
    status: str  # active or request
    request_to_me: bool
    last_preview: str
    last_message_at: datetime | None
    last_from_me: bool
    unread: bool


class ChatOut(BaseModel):
    other: UserSummary
    exists: bool
    status: str | None = None
    request_to_me: bool = False
    can_send: bool
    reason: str = ""
    blocked_by_me: bool = False
    can_delete: bool = False  # only chats between two visitors; chats with hosts are kept to protect against scams
    other_read_at: datetime | None = None
    messages: list[MessageOut]


class ReportIn(BaseModel):
    reason: str = Field(min_length=3, max_length=500)


class NotificationOut(BaseModel):
    id: uuid.UUID
    kind: str
    text: str
    actor: UserSummary | None = None
    post: PostPreview | None = None
    read: bool
    created_at: datetime



# ---------- Bookings ----------

class SlotOut(BaseModel):
    time: str
    spots_left: int


class DayOut(BaseModel):
    date: date
    open: bool
    slots: list[SlotOut]


class AvailabilityOut(BaseModel):
    max_guests: int
    booking_fee_cents: int  # 0 for Premium members
    days: list[DayOut]


class BookingIn(BaseModel):
    experience_id: uuid.UUID
    date: date
    time: str = Field(pattern=r"^([01][0-9]|2[0-3]):[0-5][0-9]$")
    guests: int = Field(ge=1, le=100)
    method: str = Field(pattern="^(wallet|card)$")
    card_id: uuid.UUID | None = None


class BookingExperience(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    category: str
    image_url: str | None = None
    duration_minutes: int


class BookingOut(BaseModel):
    id: uuid.UUID
    experience: BookingExperience
    visitor: UserSummary
    host: UserSummary
    date: date
    time: str
    guests: int
    unit_price_cents: int
    subtotal_cents: int
    booking_fee_cents: int
    total_cents: int
    method: str
    card_label: str | None = None
    status: str
    reference: str
    created_at: datetime
    review_rating: int | None = None  # the stars the visitor gave, once reviewed



# ---------- 4D Story ----------

class StoryCard(BaseModel):
    url: str = Field(max_length=500)
    caption: str = Field(default="", max_length=120)


class StoryIn(BaseModel):
    cards: list[StoryCard] = Field(min_length=4, max_length=8)
    voice_url: str | None = Field(default=None, max_length=500)
    sound_url: str | None = Field(default=None, max_length=500)
    sound_name: str | None = Field(default=None, max_length=60)


class SoundOut(BaseModel):
    id: str
    name: str
    category: str
    url: str



# ---------- Learn online ----------

class LessonIn(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    needs: str = Field(default="", max_length=300)
    video_url: str = Field(max_length=500)
    duration_seconds: int = Field(default=0, ge=0, le=6 * 3600)
    is_free: bool = False


class LessonOut(BaseModel):
    id: uuid.UUID
    experience_id: uuid.UUID
    title: str
    needs: str
    duration_seconds: int
    position: int
    is_free: bool
    locked: bool  # true when it needs Premium and this person doesn't have it
    video_url: str | None = None  # left out when locked


class LessonDetail(LessonOut):
    experience_title: str
    host: UserSummary


class WatchIn(BaseModel):
    seconds: int = Field(ge=1, le=60)


# ---------- Rootsie (AI helper) ----------

class ChatTurn(BaseModel):
    role: str = Field(pattern="^(user|assistant)$")
    content: str = Field(min_length=1, max_length=1500)


class AssistantIn(BaseModel):
    messages: list[ChatTurn] = Field(min_length=1, max_length=20)

    @field_validator("messages")
    @classmethod
    def ends_with_user(cls, v: list[ChatTurn]) -> list[ChatTurn]:
        if v[-1].role != "user":
            raise ValueError("The last message must be yours")
        return v


class AssistantButton(BaseModel):
    label: str
    path: str


class AssistantOut(BaseModel):
    reply: str
    experiences: list[ExperienceOut] = []
    buttons: list[AssistantButton] = []
    left_today: int


# ---------- Community history ----------

class CommunityIn(BaseModel):
    story: str = Field(default="", max_length=3000)
    photos: list[str] = Field(default=[], max_length=6)

    @field_validator("story")
    @classmethod
    def trim_story(cls, v: str) -> str:
        return v.strip()


# ---------- Reviews ----------

class ReviewIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str = Field(default="", max_length=600)

    @field_validator("comment")
    @classmethod
    def trim_comment(cls, v: str) -> str:
        return v.strip()


class ReplyIn(BaseModel):
    reply: str = Field(min_length=1, max_length=400)

    @field_validator("reply")
    @classmethod
    def trim_reply(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Write a reply first")
        return v


class ReviewOut(BaseModel):
    id: uuid.UUID
    rating: int
    comment: str
    reply: str | None = None
    replied_at: datetime | None = None
    created_at: datetime
    visitor_name: str
    visitor_avatar: str | None = None
    experience_id: uuid.UUID
    experience_title: str


class ReviewsPage(BaseModel):
    rating: float | None = None
    count: int = 0
    stars: dict[int, int] = {}  # how many 5, 4, 3, 2, 1 star reviews
    reviews: list[ReviewOut] = []