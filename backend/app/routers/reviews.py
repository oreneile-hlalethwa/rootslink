"""Reviews: visitors rate a visit after it happened, hosts can reply once (and edit the reply)."""

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import current_user
from app.database import get_db
from app.models import Booking, Experience, Review
from app.notify import notify
from app.routers.bookings import SA_TIME
from app.routers.me import _get_or_create_profile
from app.schemas import ReplyIn, ReviewIn, ReviewOut, ReviewsPage

router = APIRouter(tags=["reviews"])


def _out(r: Review) -> ReviewOut:
    return ReviewOut(
        id=r.id,
        rating=r.rating,
        comment=r.comment,
        reply=r.reply,
        replied_at=r.replied_at,
        created_at=r.created_at,
        visitor_name=r.visitor.full_name,
        visitor_avatar=r.visitor.avatar_url,
        experience_id=r.experience_id,
        experience_title=r.experience.title,
    )


def _page(db: Session, where, limit: int) -> ReviewsPage:
    stars = dict(db.execute(select(Review.rating, func.count()).where(where).group_by(Review.rating)).all())
    count = sum(stars.values())
    total = sum(k * v for k, v in stars.items())
    rows = db.scalars(select(Review).where(where).order_by(Review.created_at.desc()).limit(limit)).all()
    return ReviewsPage(
        rating=round(total / count, 1) if count else None,
        count=count,
        stars={k: stars.get(k, 0) for k in (5, 4, 3, 2, 1)},
        reviews=[_out(r) for r in rows],
    )


@router.post("/bookings/{booking_id}/review", response_model=ReviewOut, status_code=status.HTTP_201_CREATED)
def add_review(booking_id: uuid.UUID, data: ReviewIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    b = db.get(Booking, booking_id)
    if b is None or b.visitor_id != me.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Booking not found")
    if b.status != "confirmed":
        raise HTTPException(status.HTTP_409_CONFLICT, "Only confirmed visits can be reviewed")
    now = datetime.now(SA_TIME)
    if (b.date.isoformat(), b.time) > (now.date().isoformat(), now.strftime("%H:%M")):
        raise HTTPException(status.HTTP_409_CONFLICT, "You can review once the visit has started")
    if db.scalar(select(Review.id).where(Review.booking_id == b.id)):
        raise HTTPException(status.HTTP_409_CONFLICT, "You already reviewed this visit")

    exp = db.scalars(select(Experience).where(Experience.id == b.experience_id).with_for_update(of=Experience)).first()
    review = Review(
        booking_id=b.id,
        experience_id=b.experience_id,
        host_id=b.host_id,
        visitor_id=me.id,
        rating=data.rating,
        comment=data.comment,
    )
    db.add(review)
    exp.rating_total += data.rating
    exp.rating_count += 1
    notify(db, b.host_id, me.id, "review", f"rated {exp.title} {data.rating} star{'s' if data.rating > 1 else ''}"[:200])
    db.commit()
    db.refresh(review)
    return _out(review)


@router.get("/experiences/{experience_id}/reviews", response_model=ReviewsPage)
def experience_reviews(
    experience_id: uuid.UUID,
    limit: int = Query(default=20, ge=1, le=50),
    token: dict = Depends(current_user),
    db: Session = Depends(get_db),
):
    exp = db.get(Experience, experience_id)
    if exp is None or (exp.status != "live" and str(exp.host_id) != token["sub"]):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Experience not found")
    return _page(db, Review.experience_id == experience_id, limit)


@router.get("/host/reviews", response_model=ReviewsPage)
def my_reviews(token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    if me.role != "host":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Hosts only")
    return _page(db, Review.host_id == me.id, 50)


@router.put("/reviews/{review_id}/reply", response_model=ReviewOut)
def reply(review_id: uuid.UUID, data: ReplyIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    r = db.get(Review, review_id)
    if r is None or r.host_id != me.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Review not found")
    first = r.reply is None
    r.reply = data.reply
    r.replied_at = datetime.now(timezone.utc)
    if first:
        notify(db, r.visitor_id, me.id, "review_reply", f"replied to your review of {r.experience.title}"[:200])
    db.commit()
    db.refresh(r)
    return _out(r)