import secrets
import uuid

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import current_user
from app.database import get_db
from app.models import Profile
from app.schemas import ProfileOut, ProfileUpdate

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
    for field, value in changes.model_dump(exclude_unset=True).items():
        setattr(profile, field, value)
    db.commit()
    db.refresh(profile)
    return profile