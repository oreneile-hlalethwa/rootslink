"""Learn online: video lessons, the Premium lock, watch time, and what hosts earn from it.

How hosts earn: 40% of all Premium money paid in a month is shared between hosts,
by how many seconds of their locked (Premium) lessons were watched that month.
"""

import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import current_user
from app.database import get_db
from app.media import is_our_media
from app.models import Experience, Lesson, LessonWatch, Profile, Transaction
from app.routers.me import _get_or_create_profile
from app.schemas import LessonDetail, LessonIn, LessonOut, UserSummary, WatchIn

router = APIRouter(tags=["lessons"])

HOST_SHARE = 0.40  # of Premium money each month
SA_TIME = timezone(timedelta(hours=2))


def _month() -> str:
    return datetime.now(SA_TIME).strftime("%Y-%m")


def _premium(p: Profile) -> bool:
    return bool(p.premium_until and p.premium_until > datetime.now(timezone.utc))


def _can_watch(lesson: Lesson, me: Profile) -> bool:
    return lesson.is_free or _premium(me) or lesson.experience.host_id == me.id


def _out(lesson: Lesson, me: Profile) -> dict:
    ok = _can_watch(lesson, me)
    return {
        "id": lesson.id,
        "experience_id": lesson.experience_id,
        "title": lesson.title,
        "needs": lesson.needs,
        "duration_seconds": lesson.duration_seconds,
        "position": lesson.position,
        "is_free": lesson.is_free,
        "locked": not ok,
        "video_url": lesson.video_url if ok else None,  # the video link is only given to people allowed to watch
    }


def _own_online(experience_id: uuid.UUID, me: Profile, db: Session) -> Experience:
    exp = db.get(Experience, experience_id)
    if exp is None or exp.host_id != me.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Experience not found")
    if exp.kind != "online":
        raise HTTPException(status.HTTP_409_CONFLICT, "Lessons are only for Learn online experiences")
    return exp


def _own_lesson(lesson_id: uuid.UUID, me: Profile, db: Session) -> Lesson:
    lesson = db.get(Lesson, lesson_id)
    if lesson is None or lesson.experience.host_id != me.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Lesson not found")
    return lesson


# ---------- viewing ----------

@router.get("/experiences/{experience_id}/lessons", response_model=list[LessonOut])
def list_lessons(experience_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    exp = db.get(Experience, experience_id)
    if exp is None or (exp.status != "live" and exp.host_id != me.id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Experience not found")
    rows = db.scalars(select(Lesson).where(Lesson.experience_id == experience_id).order_by(Lesson.position, Lesson.created_at)).unique().all()
    return [_out(lesson, me) for lesson in rows]


@router.get("/lessons/{lesson_id}", response_model=LessonDetail)
def get_lesson(lesson_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    lesson = db.get(Lesson, lesson_id)
    if lesson is None or (lesson.experience.status != "live" and lesson.experience.host_id != me.id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Lesson not found")
    host = db.get(Profile, lesson.experience.host_id)
    return {**_out(lesson, me), "experience_title": lesson.experience.title, "host": UserSummary.model_validate(host)}


@router.post("/lessons/{lesson_id}/watch", status_code=status.HTTP_204_NO_CONTENT)
def record_watch(lesson_id: uuid.UUID, data: WatchIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """The player reports every few seconds of watching. Only counts for people allowed to watch, never the host."""
    me = _get_or_create_profile(token, db)
    lesson = db.get(Lesson, lesson_id)
    if lesson is None or not _can_watch(lesson, me) or lesson.experience.host_id == me.id:
        return
    month = _month()
    row = db.get(LessonWatch, (me.id, lesson_id, month))
    if row is None:
        db.add(LessonWatch(user_id=me.id, lesson_id=lesson_id, month=month, seconds=data.seconds))
    else:
        # Can't count more than the lesson's length, so replaying all day can't inflate earnings
        limit = max(lesson.duration_seconds, 60) * 3
        row.seconds = min(limit, row.seconds + data.seconds)
    db.commit()


# ---------- host: manage lessons ----------

@router.post("/experiences/{experience_id}/lessons", response_model=LessonOut, status_code=status.HTTP_201_CREATED)
def add_lesson(experience_id: uuid.UUID, data: LessonIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    exp = _own_online(experience_id, me, db)
    if not is_our_media(data.video_url, "experiences"):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Upload the video in the app first")
    count = db.scalar(select(func.count()).select_from(Lesson).where(Lesson.experience_id == exp.id))
    if count >= 30:
        raise HTTPException(status.HTTP_409_CONFLICT, "An experience can have up to 30 lessons")
    lesson = Lesson(experience_id=exp.id, position=count, **data.model_dump())
    db.add(lesson)
    db.commit()
    db.refresh(lesson)
    return _out(lesson, me)


@router.put("/lessons/{lesson_id}", response_model=LessonOut)
def update_lesson(lesson_id: uuid.UUID, data: LessonIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    lesson = _own_lesson(lesson_id, me, db)
    if not is_our_media(data.video_url, "experiences"):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Upload the video in the app first")
    for field, value in data.model_dump().items():
        setattr(lesson, field, value)
    db.commit()
    db.refresh(lesson)
    return _out(lesson, me)


@router.post("/lessons/{lesson_id}/move", response_model=list[LessonOut])
def move_lesson(lesson_id: uuid.UUID, by: int, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """by=-1 moves it up, by=1 moves it down."""
    me = _get_or_create_profile(token, db)
    lesson = _own_lesson(lesson_id, me, db)
    rows = list(db.scalars(select(Lesson).where(Lesson.experience_id == lesson.experience_id).order_by(Lesson.position, Lesson.created_at)).unique().all())
    i = rows.index(lesson)
    j = i + (1 if by > 0 else -1)
    if 0 <= j < len(rows):
        rows[i], rows[j] = rows[j], rows[i]
    for pos, row in enumerate(rows):
        row.position = pos
    db.commit()
    return [_out(r, me) for r in rows]


@router.delete("/lessons/{lesson_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_lesson(lesson_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    db.delete(_own_lesson(lesson_id, me, db))
    db.commit()


# ---------- host: earnings ----------

@router.get("/host/lesson-earnings")
def lesson_earnings(token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """This month so far: watch time on the host's Premium lessons and their estimated share of the Premium pool."""
    me = _get_or_create_profile(token, db)
    if me.role != "host":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Hosts only")
    month = _month()
    start = datetime.strptime(month, "%Y-%m").replace(tzinfo=SA_TIME)

    paid_lessons = select(Lesson.id).join(Experience, Experience.id == Lesson.experience_id).where(Lesson.is_free.is_(False))
    mine = paid_lessons.where(Experience.host_id == me.id)

    my_seconds = int(db.scalar(select(func.coalesce(func.sum(LessonWatch.seconds), 0)).where(LessonWatch.month == month, LessonWatch.lesson_id.in_(mine))))
    all_seconds = int(db.scalar(select(func.coalesce(func.sum(LessonWatch.seconds), 0)).where(LessonWatch.month == month, LessonWatch.lesson_id.in_(paid_lessons))))
    viewers = db.scalar(select(func.count(func.distinct(LessonWatch.user_id))).where(LessonWatch.month == month, LessonWatch.lesson_id.in_(select(Lesson.id).join(Experience, Experience.id == Lesson.experience_id).where(Experience.host_id == me.id))))
    premium_money = -int(
        db.scalar(select(func.coalesce(func.sum(Transaction.amount_cents), 0)).where(Transaction.kind == "subscription", Transaction.created_at >= start))
    )
    pool = round(premium_money * HOST_SHARE)
    share = (my_seconds / all_seconds) if all_seconds else 0
    lessons = db.scalar(select(func.count()).select_from(Lesson).join(Experience, Experience.id == Lesson.experience_id).where(Experience.host_id == me.id))
    return {
        "month": month,
        "lessons": lessons,
        "watch_minutes": round(my_seconds / 60),
        "viewers": viewers,
        "share_percent": round(share * 100, 1),
        "pool_cents": pool,
        "estimated_cents": round(pool * share),
    }