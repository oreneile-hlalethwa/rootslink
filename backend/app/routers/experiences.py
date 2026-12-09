import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import current_user
from app.database import get_db
from app.models import Experience, Profile
from app.routers.me import _get_or_create_profile
from app.schemas import CATEGORIES, ExperienceIn, ExperienceOut, StatusIn

router = APIRouter(prefix="/experiences", tags=["experiences"])


def _require_host(token: dict, db: Session) -> Profile:
    profile = _get_or_create_profile(token, db)
    if profile.role != "host":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only hosts can manage experiences")
    return profile


def _own_experience(experience_id: uuid.UUID, host: Profile, db: Session) -> Experience:
    experience = db.get(Experience, experience_id)
    # Same message whether it doesn't exist or belongs to someone else, so ids can't be probed
    if experience is None or experience.host_id != host.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Experience not found")
    return experience


@router.get("/categories", response_model=list[str])
def list_categories():
    return CATEGORIES


@router.get("", response_model=list[ExperienceOut])
def list_live_experiences(
    category: str | None = None,
    token: dict = Depends(current_user),
    db: Session = Depends(get_db),
):
    """The visitor feed: every live experience, newest first."""
    query = select(Experience).where(Experience.status == "live").order_by(Experience.created_at.desc())
    if category:
        query = query.where(Experience.category == category)
    return db.scalars(query).all()


@router.get("/mine", response_model=list[ExperienceOut])
def list_my_experiences(token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """A host's own experiences, drafts included."""
    host = _require_host(token, db)
    query = select(Experience).where(Experience.host_id == host.id).order_by(Experience.created_at.desc())
    return db.scalars(query).all()


@router.get("/{experience_id}", response_model=ExperienceOut)
def get_experience(experience_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    experience = db.get(Experience, experience_id)
    is_owner = experience is not None and str(experience.host_id) == token["sub"]
    if experience is None or (experience.status != "live" and not is_owner):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Experience not found")
    return experience


@router.post("", response_model=ExperienceOut, status_code=status.HTTP_201_CREATED)
def create_experience(data: ExperienceIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """New experiences start as drafts; the host publishes when ready."""
    host = _require_host(token, db)
    experience = Experience(host_id=host.id, status="draft", **data.model_dump())
    db.add(experience)
    db.commit()
    db.refresh(experience)
    return experience


@router.put("/{experience_id}", response_model=ExperienceOut)
def update_experience(
    experience_id: uuid.UUID,
    data: ExperienceIn,
    token: dict = Depends(current_user),
    db: Session = Depends(get_db),
):
    host = _require_host(token, db)
    experience = _own_experience(experience_id, host, db)
    for field, value in data.model_dump().items():
        setattr(experience, field, value)
    db.commit()
    db.refresh(experience)
    return experience


@router.patch("/{experience_id}/status", response_model=ExperienceOut)
def set_status(
    experience_id: uuid.UUID,
    data: StatusIn,
    token: dict = Depends(current_user),
    db: Session = Depends(get_db),
):
    """Publish (live) or unpublish (draft) an experience."""
    host = _require_host(token, db)
    experience = _own_experience(experience_id, host, db)
    experience.status = data.status
    db.commit()
    db.refresh(experience)
    return experience


@router.delete("/{experience_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_experience(experience_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    host = _require_host(token, db)
    experience = _own_experience(experience_id, host, db)
    db.delete(experience)
    db.commit()