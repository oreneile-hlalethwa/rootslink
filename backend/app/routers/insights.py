"""Host Insights: real earnings, views, bookings, ratings and the busiest times."""

from collections import Counter
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import current_user
from app.database import get_db
from app.models import Booking, Experience, ExperienceView, Transaction
from app.routers.bookings import SA_TIME
from app.routers.me import _get_or_create_profile

router = APIRouter(tags=["insights"])

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
DAY_NAMES = ["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"]


def _buckets(period: str, today):
    """(label, first day, day after last) for each bar, oldest first, plus the whole period's start."""
    if period == "week":
        bars = [(DAYS[d.weekday()], d, d + timedelta(days=1)) for d in (today - timedelta(days=i) for i in range(6, -1, -1))]
    elif period == "month":
        start = today - timedelta(days=27)
        bars = [(f"W{i + 1}", start + timedelta(days=7 * i), start + timedelta(days=7 * (i + 1))) for i in range(4)]
    else:
        bars = []
        y, m = today.year, today.month
        for i in range(11, -1, -1):
            yy, mm = (y, m - i) if m - i > 0 else (y - 1, m - i + 12)
            first = today.replace(year=yy, month=mm, day=1)
            nxt = first.replace(year=yy + (mm == 12), month=1 if mm == 12 else mm + 1)
            bars.append((MONTHS[mm - 1], first, nxt))
    return bars


def _start(day):
    return datetime(day.year, day.month, day.day, tzinfo=SA_TIME)


@router.get("/host/insights")
def insights(
    period: str = Query(default="week", pattern="^(week|month|year)$"),
    token: dict = Depends(current_user),
    db: Session = Depends(get_db),
):
    me = _get_or_create_profile(token, db)
    if me.role != "host":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Hosts only")

    today = datetime.now(SA_TIME).date()
    bars = _buckets(period, today)
    start, end = bars[0][1], bars[-1][2]
    length = end - start
    prev_start = start - length

    # Earnings: money received (QR payments and accepted bookings), already after the 5% fee
    tx = db.execute(
        select(Transaction.created_at, Transaction.amount_cents).where(
            Transaction.user_id == me.id, Transaction.kind == "received", Transaction.created_at >= _start(prev_start)
        )
    ).all()
    values = []
    for _, a, b in bars:
        values.append(sum(c for t, c in tx if _start(a) <= t < _start(b)))
    total = sum(values)
    previous = sum(c for t, c in tx if _start(prev_start) <= t < _start(start))

    exp_ids = db.scalars(select(Experience.id).where(Experience.host_id == me.id)).all()

    def views_between(a, b):
        if not exp_ids:
            return 0
        return db.scalar(
            select(func.count()).select_from(ExperienceView).where(
                ExperienceView.experience_id.in_(exp_ids), ExperienceView.day >= a, ExperienceView.day < b
            )
        ) or 0

    views = views_between(start, end)
    prev_views = views_between(prev_start, start)

    bookings = db.scalars(select(Booking).where(Booking.host_id == me.id, Booking.created_at >= _start(start))).all()
    counts = Counter(b.status for b in bookings)

    # Top experiences in this period by bookings, with their views
    per_exp = Counter(b.experience_id for b in bookings if b.status in ("requested", "confirmed"))
    exps = {e.id: e for e in db.scalars(select(Experience).where(Experience.host_id == me.id)).all()}
    view_rows = dict(
        db.execute(
            select(ExperienceView.experience_id, func.count())
            .where(ExperienceView.experience_id.in_(exp_ids or [None]), ExperienceView.day >= start, ExperienceView.day < end)
            .group_by(ExperienceView.experience_id)
        ).all()
    )
    ranked = sorted(exps.values(), key=lambda e: (per_exp.get(e.id, 0), view_rows.get(e.id, 0)), reverse=True)[:4]
    top = [
        {"id": str(e.id), "title": e.title, "bookings": per_exp.get(e.id, 0), "views": view_rows.get(e.id, 0), "status": e.status}
        for e in ranked
    ]

    # Rating across all experiences
    rated = [e for e in exps.values() if e.rating_count]
    rating_count = sum(e.rating_count for e in rated)
    rating = round(sum(e.rating_total for e in rated) / rating_count, 1) if rating_count else None

    # Busiest day and start time, from every booking that wasn't declined or cancelled
    all_bookings = db.execute(
        select(Booking.date, Booking.time).where(Booking.host_id == me.id, Booking.status.in_(("requested", "confirmed")))
    ).all()
    busiest = None
    if len(all_bookings) >= 3:
        (day, _), = Counter(d.weekday() for d, _ in all_bookings).most_common(1) or [(None, 0)]
        (time, _), = Counter(t for _, t in all_bookings).most_common(1)
        busiest = {"day": DAY_NAMES[day], "time": time}

    return {
        "period": period,
        "earnings_cents": total,
        "previous_cents": previous,
        "bars": [{"label": label, "cents": v} for (label, _, _), v in zip(bars, values)],
        "views": views,
        "previous_views": prev_views,
        "bookings": {
            "total": len(bookings),
            "confirmed": counts.get("confirmed", 0),
            "waiting": counts.get("requested", 0),
            "declined": counts.get("declined", 0),
            "cancelled": counts.get("cancelled", 0),
        },
        "rating": rating,
        "rating_count": rating_count,
        "top": top,
        "busiest": busiest,
        "listings": len(exps),
        "live_listings": sum(1 for e in exps.values() if e.status == "live"),
    }