import secrets
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import current_user
from app.config import settings
from app.database import get_db
from app.media import is_our_media
from app.models import Experience, PayoutAccount, Profile, SavedExperience
from app.schemas import BANKS, CommunityIn, ExperienceOut, PayoutIn, PayoutOut, ProfileOut, ProfileUpdate

router = APIRouter(prefix="/me", tags=["profile"])


def ensure_pay_code(profile: Profile, db: Session) -> None:
    """Gives a host a unique code for their payment QR, like RLK7M2QX."""
    if profile.pay_code:
        return
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O or 1/I, easier to type
    while True:
        code = "RL" + "".join(secrets.choice(alphabet) for _ in range(6))
        if not db.scalars(select(Profile).where(Profile.pay_code == code)).first():
            profile.pay_code = code
            return


def _get_or_create_profile(token: dict, db: Session) -> Profile:
    """The first time a user calls the API, copy their sign-up details into the profiles table."""
    user_id = uuid.UUID(token["sub"])
    profile = db.get(Profile, user_id)
    if profile:
        return profile

    meta = token.get("user_metadata") or {}
    role = "host" if meta.get("role") == "host" else "visitor"
    profile = Profile(
        id=user_id,
        role=role,
        full_name=meta.get("full_name", ""),
        email=token.get("email", ""),
        phone=meta.get("phone", ""),
        country=meta.get("country"),
        interests=meta.get("interests") or [],
        province=meta.get("province"),
        community=meta.get("community"),
        offerings=meta.get("offerings") or [],
        languages=meta.get("languages"),
        verification_status="pending" if role == "host" else None,
    )
    if role == "host":
        ensure_pay_code(profile, db)
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile


@router.get("", response_model=ProfileOut)
def read_me(token: dict = Depends(current_user), db: Session = Depends(get_db)):
    return _get_or_create_profile(token, db)


@router.put("", response_model=ProfileOut)
def update_me(changes: ProfileUpdate, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    profile = _get_or_create_profile(token, db)
    avatar = changes.avatar_url
    # A profile picture must be one uploaded to our Cloudinary, not any link from the internet
    if avatar and not (avatar.startswith(f"https://res.cloudinary.com/{settings.cloudinary_cloud_name}/") and "/rootslink/avatars/" in avatar):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Upload the picture in the app first")
    for field, value in changes.model_dump(exclude_unset=True).items():
        setattr(profile, field, value)
    db.commit()
    db.refresh(profile)
    return profile


# ---------- Payout details (hosts) ----------

def _payout_out(acc: PayoutAccount) -> PayoutOut:
    # Only the last 4 digits ever go back to the app
    return PayoutOut(
        bank=acc.bank,
        holder=acc.holder,
        account_type=acc.account_type,
        last4=acc.account_number[-4:],
        branch_code=acc.branch_code,
        updated_at=acc.updated_at,
    )


def _require_host(token: dict, db: Session) -> Profile:
    profile = _get_or_create_profile(token, db)
    if profile.role != "host":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Hosts only")
    return profile


@router.get("/payout", response_model=PayoutOut | None)
def read_payout(token: dict = Depends(current_user), db: Session = Depends(get_db)):
    host = _require_host(token, db)
    acc = db.get(PayoutAccount, host.id)
    return _payout_out(acc) if acc else None


@router.put("/payout", response_model=PayoutOut)
def save_payout(data: PayoutIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    host = _require_host(token, db)
    acc = db.get(PayoutAccount, host.id)
    if acc is None:
        acc = PayoutAccount(user_id=host.id)
        db.add(acc)
    acc.bank = data.bank
    acc.holder = data.holder
    acc.account_type = data.account_type
    acc.account_number = data.account_number
    acc.branch_code = BANKS[data.bank]
    db.commit()
    db.refresh(acc)
    return _payout_out(acc)


# ---------- Community history (hosts) ----------

@router.put("/community", response_model=ProfileOut)
def save_community(data: CommunityIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    host = _require_host(token, db)
    photos = []
    for url in data.photos:
        if not is_our_media(url, "experiences"):
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Upload the photos in the app first")
        if url not in photos:
            photos.append(url)
    host.community_story = data.story
    host.community_photos = photos
    db.commit()
    db.refresh(host)
    return host


# ---------- Saved experiences (visitors) ----------

@router.get("/saved", response_model=list[ExperienceOut])
def list_saved(token: dict = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(SavedExperience)
        .where(SavedExperience.user_id == uuid.UUID(token["sub"]))
        .order_by(SavedExperience.created_at.desc())
    ).all()
    # A saved experience the host took down stays saved but is hidden until it is live again
    return [r.experience for r in rows if r.experience.status == "live"]


@router.get("/saved/ids", response_model=list[uuid.UUID])
def saved_ids(token: dict = Depends(current_user), db: Session = Depends(get_db)):
    return db.scalars(
        select(SavedExperience.experience_id).where(SavedExperience.user_id == uuid.UUID(token["sub"]))
    ).all()


@router.put("/saved/{experience_id}", status_code=status.HTTP_204_NO_CONTENT)
def save_experience(experience_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    exp = db.get(Experience, experience_id)
    if exp is None or exp.status != "live":
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Experience not found")
    if exp.host_id == me.id:
        raise HTTPException(status.HTTP_409_CONFLICT, "You can't save your own experience")
    if db.get(SavedExperience, (me.id, experience_id)) is None:
        db.add(SavedExperience(user_id=me.id, experience_id=experience_id))
        db.commit()


@router.delete("/saved/{experience_id}", status_code=status.HTTP_204_NO_CONTENT)
def unsave_experience(experience_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    row = db.get(SavedExperience, (uuid.UUID(token["sub"]), experience_id))
    if row:
        db.delete(row)
        db.commit()