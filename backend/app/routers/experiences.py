import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.auth import current_user
from app.database import get_db
from app.media import is_our_media
from app.models import Experience, ExperienceView, Profile
from app.sound_library import is_library_sound, library
from app.routers.me import _get_or_create_profile
from app.schemas import CATEGORIES, ExperienceIn, ExperienceOut, SoundOut, StatusIn, StoryIn

router = APIRouter(prefix="/experiences", tags=["experiences"])
SA_TIME = timezone(timedelta(hours=2))


def _require_host(token: dict, db: Session) -> Profile:
    profile = _get_or_create_profile(token, db)
    if profile.role != "host":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only hosts can manage experiences")
    return profile


def _clean_media(data: ExperienceIn) -> dict:
    """Photos must be uploaded through the app. The first photo becomes the cover."""
    values = data.model_dump()
    for url in data.photos:
        if not is_our_media(url, "experiences"):
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Upload photos in the app first")
    if data.vr_url and not (is_our_media(data.vr_url, "experiences") or data.vr_url.startswith("https://")):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "That 360 video link isn't valid")
    if data.photos:
        values["image_url"] = data.photos[0]
    return values


def _own_experience(experience_id: uuid.UUID, host: Profile, db: Session) -> Experience:
    experience = db.get(Experience, experience_id)
    # Same message whether it doesn't exist or belongs to someone else, so ids can't be probed
    if experience is None or experience.host_id != host.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Experience not found")
    return experience


@router.get("/sounds", response_model=list[SoundOut])
def sound_library():
    """Background sounds hosts can choose for a 4D Story (filled in app/sound_library.py)."""
    return library()


@router.put("/{experience_id}/story", response_model=ExperienceOut)
def save_story(experience_id: uuid.UUID, data: StoryIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """Saves the 4D Story: 4 to 8 photo cards with captions, an optional voice note and an optional background sound."""
    host = _require_host(token, db)
    experience = _own_experience(experience_id, host, db)
    for card in data.cards:
        if not is_our_media(card.url, "experiences"):
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Story photos must be uploaded in the app")
    if data.voice_url and not is_our_media(data.voice_url, "audio"):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Record or upload the voice note in the app")
    if data.sound_url and not (is_our_media(data.sound_url, "audio") or is_library_sound(data.sound_url)):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Choose a sound from the library or upload your own")
    experience.story = data.model_dump()
    db.commit()
    db.refresh(experience)
    return experience


@router.delete("/{experience_id}/story", response_model=ExperienceOut)
def delete_story(experience_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    host = _require_host(token, db)
    experience = _own_experience(experience_id, host, db)
    experience.story = None
    db.commit()
    db.refresh(experience)
    return experience


@router.get("/categories", response_model=list[str])
def list_categories():
    return CATEGORIES


@router.get("", response_model=list[ExperienceOut])
def list_live_experiences(
    category: str | None = None,
    kind: str | None = None,
    token: dict = Depends(current_user),
    db: Session = Depends(get_db),
):
    """The visitor feed: every live experience, newest first."""
    query = select(Experience).where(Experience.status == "live").order_by(Experience.created_at.desc())
    if category:
        query = query.where(Experience.category == category)
    if kind in ("visit", "online"):
        query = query.where(Experience.kind == kind)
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
    if not is_owner:
        # One view per person per day, for the host's Insights
        _get_or_create_profile(token, db)
        db.execute(
            pg_insert(ExperienceView)
            .values(experience_id=experience.id, viewer_id=uuid.UUID(token["sub"]), day=datetime.now(SA_TIME).date())
            .on_conflict_do_nothing()
        )
        db.commit()
    return experience


@router.post("", response_model=ExperienceOut, status_code=status.HTTP_201_CREATED)
def create_experience(data: ExperienceIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """New experiences start as drafts; the host publishes when ready."""
    host = _require_host(token, db)
    experience = Experience(host_id=host.id, status="draft", **_clean_media(data))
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
    for field, value in _clean_media(data).items():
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