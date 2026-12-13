
import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import current_user
from app.database import get_db
from app.models import Profile
from app.schemas import ProfileOut, ProfileUpdate

router = APIRouter(prefix="/me", tags=["profile"])


def _get_or_create_profile(token: dict, db: Session) -> Profile:
    """The first time a user calls the API, copy their sign-up details into the profiles table."""
    user_id = uuid.UUID(token["sub"])
    profile = db.get(Profile, user_id)

    if profile:
        return profile

    meta = token.get("user_metadata") or {}

    role = (
        meta.get("role")
        or meta.get("account_type")
        or "visitor"
    ).lower()

    if role not in {"host", "visitor"}:
        role = "visitor"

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

    db.add(profile)
    db.commit()
    db.refresh(profile)

    return profile


@router.get("", response_model=ProfileOut)
def read_me(
    token: dict = Depends(current_user),
    db: Session = Depends(get_db),
):
    return _get_or_create_profile(token, db)


@router.put("", response_model=ProfileOut)
def update_me(
    changes: ProfileUpdate,
    token: dict = Depends(current_user),
    db: Session = Depends(get_db),
):
    profile = _get_or_create_profile(token, db)

    for field, value in changes.model_dump(exclude_unset=True).items():
        setattr(profile, field, value)

    db.commit()
    db.refresh(profile)

    return profile
