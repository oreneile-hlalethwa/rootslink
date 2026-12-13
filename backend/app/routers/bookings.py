"""Bookings: availability, requesting, accepting, declining and cancelling.

Money flow (simulated for the prototype):
- Request: the visitor pays now (wallet or card). Nothing reaches the host yet.
- Host accepts: the host gets the guests' price minus the 5% RootsLink fee.
- Host declines or visitor cancels a request: the visitor gets everything back.
- Booking fee (R15) goes to RootsLink. Premium members don't pay it.
"""

import uuid
from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import current_user
from app.database import get_db
from app.models import Booking, Card, Experience, Profile, Review
from app.notify import notify
from app.routers.me import _get_or_create_profile
from app.routers.wallet import FEE_RATE, _record, _reference, _wallet
from app.schemas import AvailabilityOut, BookingIn, BookingOut, DayOut, SlotOut, UserSummary

router = APIRouter(tags=["bookings"])

BOOKING_FEE_CENTS = 1500  # R15 per booking, free with Premium
HOLDING = ("requested", "confirmed")  # bookings that take up spots
SA_TIME = timezone(timedelta(hours=2))


def _is_premium(profile: Profile) -> bool:
    return bool(profile.premium_until and profile.premium_until > datetime.now(timezone.utc))


def _today() -> date:
    return datetime.now(SA_TIME).date()


def _booked(db: Session, experience_id: uuid.UUID, day: date, time: str) -> int:
    return db.scalar(
        select(func.coalesce(func.sum(Booking.guests), 0)).where(
            Booking.experience_id == experience_id, Booking.date == day, Booking.time == time, Booking.status.in_(HOLDING)
        )
    )


def _out(b: Booking, db: Session) -> BookingOut:
    host = db.get(Profile, b.host_id)
    return BookingOut(
        id=b.id,
        experience=b.experience,
        visitor=UserSummary.model_validate(b.visitor),
        host=UserSummary.model_validate(host),
        date=b.date,
        time=b.time,
        guests=b.guests,
        unit_price_cents=b.unit_price_cents,
        subtotal_cents=b.subtotal_cents,
        booking_fee_cents=b.booking_fee_cents,
        total_cents=b.total_cents,
        method=b.method,
        card_label=b.card_label,
        status=b.status,
        reference=b.reference,
        created_at=b.created_at,
        review_rating=db.scalar(select(Review.rating).where(Review.booking_id == b.id)),
    )


def _money(cents: int) -> str:
    return f"R{cents / 100:.2f}"


def _when(b: Booking) -> str:
    return f"{b.date.strftime('%a %d %b')} at {b.time}"


# ---------- availability ----------

@router.get("/experiences/{experience_id}/availability", response_model=AvailabilityOut)
def availability(
    experience_id: uuid.UUID,
    days: int = Query(default=14, ge=1, le=60),
    token: dict = Depends(current_user),
    db: Session = Depends(get_db),
):
    """The next few days with open times and how many spots are left in each."""
    me = _get_or_create_profile(token, db)
    exp = db.get(Experience, experience_id)
    if exp is None or exp.status != "live":
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Experience not found")

    now = datetime.now(SA_TIME)
    result = []
    for i in range(days):
        day = now.date() + timedelta(days=i)
        slots = []
        if day.weekday() in (exp.weekdays or []):
            for t in exp.slot_times or []:
                if i == 0 and t <= now.strftime("%H:%M"):
                    continue  # already started today
                slots.append(SlotOut(time=t, spots_left=max(0, exp.max_guests - _booked(db, exp.id, day, t))))
        result.append(DayOut(date=day, open=any(s.spots_left > 0 for s in slots), slots=slots))
    return AvailabilityOut(
        max_guests=exp.max_guests,
        booking_fee_cents=0 if _is_premium(me) else BOOKING_FEE_CENTS,
        days=result,
    )


# ---------- visitor ----------

@router.post("/bookings", response_model=BookingOut, status_code=status.HTTP_201_CREATED)
def request_booking(data: BookingIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    if me.role != "visitor":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only visitors can book")
    exp = db.scalars(select(Experience).where(Experience.id == data.experience_id).with_for_update(of=Experience)).unique().first()
    if exp is None or exp.status != "live":
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Experience not found")
    if exp.kind == "online":
        raise HTTPException(status.HTTP_409_CONFLICT, "This is an online lesson. Watch it instead of booking.")

    now = datetime.now(SA_TIME)
    if data.date < now.date() or (data.date == now.date() and data.time <= now.strftime("%H:%M")):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "That time has already passed")
    if data.date.weekday() not in exp.weekdays or data.time not in exp.slot_times:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "The host isn't available then")
    left = exp.max_guests - _booked(db, exp.id, data.date, data.time)
    if data.guests > left:
        raise HTTPException(status.HTTP_409_CONFLICT, f"Only {left} spot{'s' if left != 1 else ''} left at that time" if left > 0 else "That time is full")

    unit = exp.price * 100
    subtotal = unit * data.guests
    fee = 0 if _is_premium(me) else BOOKING_FEE_CENTS
    total = subtotal + fee
    reference = _reference()
    card_label = None

    if data.method == "wallet":
        wallet = _wallet(me.id, db, lock=True)
        if wallet.balance_cents < total:
            raise HTTPException(status.HTTP_402_PAYMENT_REQUIRED, "Insufficient funds")
        wallet.balance_cents -= total
        _record(db, me.id, "booking", -total, f"Booking: {exp.title}"[:120], f"{data.guests} guest{'s' if data.guests > 1 else ''} · waiting for host", reference=reference)
    else:
        card = db.get(Card, data.card_id) if data.card_id else None
        if card is None or card.user_id != me.id:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Choose a card")
        card_label = f"{card.brand} •••• {card.last4}"
        _record(db, me.id, "booking", -total, f"Booking: {exp.title}"[:120], f"{card_label} · waiting for host", source="card", reference=reference)

    booking = Booking(
        experience_id=exp.id,
        visitor_id=me.id,
        host_id=exp.host_id,
        date=data.date,
        time=data.time,
        guests=data.guests,
        unit_price_cents=unit,
        subtotal_cents=subtotal,
        booking_fee_cents=fee,
        total_cents=total,
        method=data.method,
        card_label=card_label,
        status="requested",
        reference=reference,
    )
    db.add(booking)
    notify(db, exp.host_id, me.id, "booking", f"{me.full_name} wants to book {exp.title} for {data.guests}, {data.date.strftime('%a %d %b')} at {data.time}")
    db.commit()
    db.refresh(booking)
    return _out(booking, db)


@router.get("/bookings/mine", response_model=list[BookingOut])
def my_trips(token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    rows = db.scalars(select(Booking).where(Booking.visitor_id == me.id).order_by(Booking.date.desc(), Booking.time.desc()).limit(100)).unique().all()
    return [_out(b, db) for b in rows]


def _refund(db: Session, b: Booking, why: str) -> None:
    """Gives the visitor back everything they paid for this booking."""
    if b.method == "wallet":
        wallet = _wallet(b.visitor_id, db, lock=True)
        wallet.balance_cents += b.total_cents
        _record(db, b.visitor_id, "refund", b.total_cents, f"Refund: {b.experience.title}"[:120], why, reference=b.reference)
    else:
        _record(db, b.visitor_id, "refund", b.total_cents, f"Refund: {b.experience.title}"[:120], f"{why} · to {b.card_label}", source="card", reference=b.reference)


def _get_booking(booking_id: uuid.UUID, db: Session, lock: bool = True) -> Booking:
    query = select(Booking).where(Booking.id == booking_id)
    if lock:
        query = query.with_for_update(of=Booking)
    b = db.scalars(query).unique().first()
    if b is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Booking not found")
    return b


@router.post("/bookings/{booking_id}/cancel", response_model=BookingOut)
def cancel(booking_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """A visitor can cancel while the host hasn't answered yet, and gets a full refund."""
    me = _get_or_create_profile(token, db)
    b = _get_booking(booking_id, db)
    if b.visitor_id != me.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Booking not found")
    if b.status != "requested":
        raise HTTPException(status.HTTP_409_CONFLICT, "Only requests the host hasn't answered can be cancelled here. Message the host to change a confirmed booking.")
    b.status = "cancelled"
    b.decided_at = datetime.now(timezone.utc)
    _refund(db, b, "You cancelled")
    notify(db, b.host_id, me.id, "booking", f"{me.full_name} cancelled their request for {b.experience.title}, {_when(b)}")
    db.commit()
    return _out(b, db)


# ---------- host ----------

@router.get("/bookings/host", response_model=list[BookingOut])
def host_bookings(token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    if me.role != "host":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Hosts only")
    rows = db.scalars(select(Booking).where(Booking.host_id == me.id).order_by(Booking.date, Booking.time).limit(200)).unique().all()
    return [_out(b, db) for b in rows]


@router.post("/bookings/{booking_id}/accept", response_model=BookingOut)
def accept(booking_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    b = _get_booking(booking_id, db)
    if b.host_id != me.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Booking not found")
    if b.status != "requested":
        raise HTTPException(status.HTTP_409_CONFLICT, "This booking was already answered")
    b.status = "confirmed"
    b.decided_at = datetime.now(timezone.utc)
    commission = round(b.subtotal_cents * FEE_RATE)
    payout = b.subtotal_cents - commission
    wallet = _wallet(me.id, db, lock=True)
    wallet.balance_cents += payout
    _record(
        db, me.id, "received", payout, f"Booking from {b.visitor.full_name}"[:120],
        f"{b.experience.title} · {_when(b)} · {_money(commission)} RootsLink fee"[:200], fee_cents=commission, reference=b.reference,
    )
    notify(db, b.visitor_id, me.id, "booking", f"{me.full_name} confirmed your booking: {b.experience.title}, {_when(b)}")
    db.commit()
    return _out(b, db)


@router.post("/bookings/{booking_id}/decline", response_model=BookingOut)
def decline(booking_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    b = _get_booking(booking_id, db)
    if b.host_id != me.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Booking not found")
    if b.status != "requested":
        raise HTTPException(status.HTTP_409_CONFLICT, "This booking was already answered")
    b.status = "declined"
    b.decided_at = datetime.now(timezone.utc)
    _refund(db, b, "Host couldn't take this booking")
    notify(db, b.visitor_id, me.id, "booking", f"{me.full_name} couldn't take your booking for {_when(b)}. You've been refunded in full.")
    db.commit()
    return _out(b, db)