"""Wallet, cards, top ups, QR payments, withdrawals, Premium and statements.

This is a simulation for the prototype: card charges always approve and no real money moves.
Real money will go through a bank or licensed payment partner later.
"""

import secrets
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import current_user
from app.database import get_db
from app.models import Booking, Card, PaymentRequest, PayoutAccount, Post, PostLike, Profile, Transaction, Wallet
from app.notify import notify
from app.routers.me import _get_or_create_profile, ensure_pay_code
from app.schemas import (
    CardIn,
    CardOut,
    PayeeOut,
    PayIn,
    PayRequestIn,
    PayRequestOut,
    StatementOut,
    SubscribeIn,
    TopUpIn,
    TransactionOut,
    WalletOut,
    WithdrawIn,
)

router = APIRouter(tags=["wallet"])

FEE_RATE = 0.05  # RootsLink commission on payments to hosts
PREMIUM_CENTS = 4900  # R49 a month
PREMIUM_DAYS = 30


# ---------- helpers ----------

def _reference() -> str:
    return "RL" + secrets.token_hex(4).upper()


def _wallet(user_id: uuid.UUID, db: Session, lock: bool = False) -> Wallet:
    """Gets the user's wallet, creating it at R0 the first time. lock=True stops two payments racing."""
    query = select(Wallet).where(Wallet.user_id == user_id)
    if lock:
        query = query.with_for_update()
    wallet = db.scalars(query).first()
    if wallet is None:
        wallet = Wallet(user_id=user_id, balance_cents=0)
        db.add(wallet)
        db.flush()
        if lock:
            wallet = db.scalars(select(Wallet).where(Wallet.user_id == user_id).with_for_update()).first()
    return wallet


def _record(db: Session, user_id, kind, amount_cents, title, detail="", source="wallet", fee_cents=0, reference=None):
    tx = Transaction(
        user_id=user_id,
        kind=kind,
        source=source,
        amount_cents=amount_cents,
        fee_cents=fee_cents,
        title=title,
        detail=detail,
        reference=reference or _reference(),
    )
    db.add(tx)
    return tx


def _luhn_ok(number: str) -> bool:
    total = 0
    for i, ch in enumerate(reversed(number)):
        n = int(ch)
        if i % 2 == 1:
            n *= 2
            if n > 9:
                n -= 9
        total += n
    return total % 10 == 0


def _brand(number: str) -> str:
    if number.startswith("4"):
        return "Visa"
    if number[:2] in {"51", "52", "53", "54", "55"} or 2221 <= int(number[:4]) <= 2720:
        return "Mastercard"
    if number[:2] in {"34", "37"}:
        return "Amex"
    return "Card"


def _own_card(card_id: uuid.UUID, user_id: uuid.UUID, db: Session) -> Card:
    card = db.get(Card, card_id)
    if card is None or card.user_id != user_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Card not found")
    return card


def _insufficient():
    raise HTTPException(status.HTTP_402_PAYMENT_REQUIRED, "Insufficient funds")


# ---------- wallet ----------

@router.get("/wallet", response_model=WalletOut)
def get_wallet(token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    if me.role == "host":
        ensure_pay_code(me, db)
    wallet = _wallet(me.id, db)
    db.commit()
    cards = db.scalars(select(Card).where(Card.user_id == me.id).order_by(Card.created_at)).all()
    txs = db.scalars(
        select(Transaction).where(Transaction.user_id == me.id).order_by(Transaction.created_at.desc()).limit(30)
    ).all()
    return WalletOut(
        balance_cents=wallet.balance_cents,
        pay_code=me.pay_code,
        premium_until=me.premium_until,
        cards=cards,
        transactions=txs,
    )


@router.post("/wallet/cards", response_model=CardOut, status_code=status.HTTP_201_CREATED)
def add_card(data: CardIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    number = "".join(ch for ch in data.number if ch.isdigit())
    if not 12 <= len(number) <= 19 or not _luhn_ok(number):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "That card number isn't valid")
    now = datetime.now(timezone.utc)
    if (data.exp_year, data.exp_month) < (now.year, now.month):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "That card has expired")
    # The full number and CVV are checked, then thrown away. Only brand and last 4 digits are saved.
    card = Card(
        user_id=me.id,
        brand=_brand(number),
        last4=number[-4:],
        holder=data.holder.strip(),
        exp_month=data.exp_month,
        exp_year=data.exp_year,
    )
    db.add(card)
    db.commit()
    db.refresh(card)
    return card


@router.delete("/wallet/cards/{card_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_card(card_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    db.delete(_own_card(card_id, me.id, db))
    db.commit()


@router.post("/wallet/topup", response_model=TransactionOut)
def top_up(data: TopUpIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """Loads money from a saved card into the wallet. Card charges always approve in the prototype."""
    me = _get_or_create_profile(token, db)
    card = _own_card(data.card_id, me.id, db)
    wallet = _wallet(me.id, db, lock=True)
    wallet.balance_cents += data.amount_cents
    tx = _record(db, me.id, "topup", data.amount_cents, "Wallet top up", f"From {card.brand} •••• {card.last4}", source="card")
    db.commit()
    db.refresh(tx)
    return tx


# ---------- QR payments ----------

@router.get("/pay/{code}", response_model=PayeeOut)
def find_payee(code: str, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """Looks up a host from the code inside their QR, so the visitor sees who they are paying."""
    host = db.scalars(select(Profile).where(Profile.pay_code == code.strip().upper())).first()
    if host is None or host.role != "host":
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No host found with that code")
    return PayeeOut(
        code=host.pay_code,
        full_name=host.full_name,
        community=host.community,
        province=host.province,
        verified=host.verification_status == "verified",
    )


def _transfer(db: Session, me: Profile, host: Profile, amount_cents: int, note: str, reference: str | None = None) -> Transaction:
    """Moves money from the visitor's wallet to the host's, minus the 5% fee. Caller commits."""
    if host.id == me.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You can't pay yourself")

    # Lock both wallets in a fixed order so two payments can't deadlock or double-spend
    first, second = sorted([me.id, host.id], key=str)
    wallets = {first: _wallet(first, db, lock=True), second: _wallet(second, db, lock=True)}
    payer, payee = wallets[me.id], wallets[host.id]

    if payer.balance_cents < amount_cents:
        _insufficient()

    fee = round(amount_cents * FEE_RATE)
    reference = reference or _reference()
    note = note.strip()
    payer.balance_cents -= amount_cents
    payee.balance_cents += amount_cents - fee
    tx = _record(db, me.id, "payment", -amount_cents, f"Paid {host.full_name}", note or "QR payment", reference=reference)
    _record(
        db, host.id, "received", amount_cents - fee, f"From {me.full_name}",
        f"{note or 'QR payment'} · R{fee / 100:.2f} RootsLink fee", fee_cents=fee, reference=reference,
    )
    notify(db, host.id, me.id, "payment", f"{me.full_name} paid you R{(amount_cents - fee) / 100:.2f}")
    return tx


@router.post("/pay", response_model=TransactionOut)
def pay_host(data: PayIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """Visitor pays a host any amount from their wallet (static QR or typed host code)."""
    me = _get_or_create_profile(token, db)
    host = db.scalars(select(Profile).where(Profile.pay_code == data.code.strip().upper())).first()
    if host is None or host.role != "host":
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No host found with that code")
    tx = _transfer(db, me, host, data.amount_cents, data.note)
    db.commit()
    db.refresh(tx)
    return tx


# ---------- payment requests: host sets the amount, visitor scans and confirms ----------

REQUEST_MINUTES = 15  # an amount QR stops working after this


def _request_out(req: PaymentRequest, host: Profile | None = None) -> PayRequestOut:
    out = PayRequestOut.model_validate(req)
    if req.status == "pending" and req.created_at < datetime.now(timezone.utc) - timedelta(minutes=REQUEST_MINUTES):
        out.status = "expired"
    if host is not None:
        out.host = PayeeOut(
            code=host.pay_code,
            full_name=host.full_name,
            community=host.community,
            province=host.province,
            verified=host.verification_status == "verified",
        )
    return out


@router.post("/pay/requests", response_model=PayRequestOut, status_code=status.HTTP_201_CREATED)
def create_request(data: PayRequestIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    if me.role != "host":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only hosts can request payments")
    req = PaymentRequest(host_id=me.id, amount_cents=data.amount_cents, note=data.note.strip())
    db.add(req)
    db.commit()
    db.refresh(req)
    return _request_out(req)


@router.get("/pay/requests/{request_id}", response_model=PayRequestOut)
def get_request(request_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """The visitor reads it after scanning; the host checks it every few seconds to see when it's paid."""
    _get_or_create_profile(token, db)
    req = db.get(PaymentRequest, request_id)
    if req is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "This payment QR isn't valid")
    return _request_out(req, db.get(Profile, req.host_id))


@router.post("/pay/requests/{request_id}/cancel", response_model=PayRequestOut)
def cancel_request(request_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    req = db.get(PaymentRequest, request_id)
    if req is None or req.host_id != me.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Request not found")
    if req.status == "pending":
        req.status = "cancelled"
        db.commit()
    return _request_out(req)


@router.post("/pay/requests/{request_id}/pay", response_model=TransactionOut)
def pay_request(request_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """Visitor confirms the exact amount the host asked for. Can only be paid once."""
    me = _get_or_create_profile(token, db)
    req = db.scalars(select(PaymentRequest).where(PaymentRequest.id == request_id).with_for_update()).first()
    if req is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "This payment QR isn't valid")
    current = _request_out(req).status
    if current != "pending":
        messages = {"paid": "This has already been paid", "declined": "This payment was declined. Ask the host for a new QR", "cancelled": "The host cancelled this request", "expired": "This QR has expired. Ask the host for a new one"}
        raise HTTPException(status.HTTP_409_CONFLICT, messages[current])

    host = db.get(Profile, req.host_id)
    try:
        tx = _transfer(db, me, host, req.amount_cents, req.note)
    except HTTPException as err:
        if err.status_code == status.HTTP_402_PAYMENT_REQUIRED:
            # Not enough money: mark it declined so the host's screen shows it too
            db.rollback()
            req = db.get(PaymentRequest, request_id)
            req.status = "declined"
            req.paid_by_name = me.full_name
            db.commit()
        raise
    req.status = "paid"
    req.paid_by_name = me.full_name
    req.reference = tx.reference
    req.paid_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(tx)
    return tx


# ---------- hosts: withdraw ----------

@router.post("/wallet/withdraw", response_model=TransactionOut)
def withdraw(data: WithdrawIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    if me.role != "host":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only hosts can withdraw")
    payout = db.get(PayoutAccount, me.id)
    if payout is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Add your payout details first")
    wallet = _wallet(me.id, db, lock=True)
    if wallet.balance_cents < data.amount_cents:
        _insufficient()
    wallet.balance_cents -= data.amount_cents
    tx = _record(db, me.id, "withdrawal", -data.amount_cents, "Withdrawal", f"To {payout.bank} ••{payout.account_number[-4:]}")
    db.commit()
    db.refresh(tx)
    return tx


# ---------- Premium ----------

@router.post("/subscribe", response_model=TransactionOut)
def subscribe(data: SubscribeIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """R49 for 30 days of Premium, paid from the wallet or a card. Adds 30 days if already active."""
    me = _get_or_create_profile(token, db)
    if data.method == "card":
        if data.card_id is None:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Choose a card")
        card = _own_card(data.card_id, me.id, db)
        tx = _record(db, me.id, "subscription", -PREMIUM_CENTS, "RootsLink Premium", f"{card.brand} •••• {card.last4}", source="card")
    else:
        wallet = _wallet(me.id, db, lock=True)
        if wallet.balance_cents < PREMIUM_CENTS:
            _insufficient()
        wallet.balance_cents -= PREMIUM_CENTS
        tx = _record(db, me.id, "subscription", -PREMIUM_CENTS, "RootsLink Premium", "From your wallet")

    now = datetime.now(timezone.utc)
    start = me.premium_until if me.premium_until and me.premium_until > now else now
    me.premium_until = start + timedelta(days=PREMIUM_DAYS)
    db.commit()
    db.refresh(tx)
    return tx


# ---------- statements ----------

@router.get("/wallet/statement", response_model=StatementOut)
def statement(month: str | None = None, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """Monthly statement. month looks like 2026-12; defaults to this month."""
    me = _get_or_create_profile(token, db)
    now = datetime.now(timezone.utc)
    try:
        year, mon = (int(x) for x in (month or now.strftime("%Y-%m")).split("-"))
        start = datetime(year, mon, 1, tzinfo=timezone.utc)
    except ValueError:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Month must look like 2026-12")
    end = datetime(year + (mon == 12), mon % 12 + 1, 1, tzinfo=timezone.utc)

    txs = db.scalars(
        select(Transaction)
        .where(Transaction.user_id == me.id, Transaction.created_at >= start, Transaction.created_at < end)
        .order_by(Transaction.created_at)
    ).all()

    money_in = sum(t.amount_cents for t in txs if t.amount_cents > 0)
    money_out = -sum(t.amount_cents for t in txs if t.amount_cents < 0)
    withdrawals = -sum(t.amount_cents for t in txs if t.kind == "withdrawal")
    fees = sum(t.fee_cents for t in txs)
    return StatementOut(
        month=f"{year:04d}-{mon:02d}",
        money_in_cents=money_in,
        fees_cents=fees,
        money_out_cents=money_out,
        withdrawals_cents=withdrawals,
        net_cents=money_in - money_out,
        count=len(txs),
        transactions=txs,
    )


# ---------- host dashboard ----------

SA_TIME = timezone(timedelta(hours=2))  # South Africa is UTC+2 all year (no daylight saving)


@router.get("/host/summary")
def host_summary(token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """Real numbers for the host home screen: earnings today, yesterday and this week, payments and likes."""
    me = _get_or_create_profile(token, db)
    if me.role != "host":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Hosts only")

    # Days start at midnight South African time, not UTC
    now = datetime.now(SA_TIME)
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    yesterday = today - timedelta(days=1)
    week = today - timedelta(days=6)

    def earned(start, end=None):
        query = select(func.coalesce(func.sum(Transaction.amount_cents), 0), func.count()).where(
            Transaction.user_id == me.id, Transaction.kind == "received", Transaction.created_at >= start
        )
        if end is not None:
            query = query.where(Transaction.created_at < end)
        total, count = db.execute(query).one()
        return int(total), int(count)

    today_cents, today_count = earned(today)
    yesterday_cents, _ = earned(yesterday, today)
    week_cents, week_count = earned(week)
    likes = db.scalar(select(func.count()).select_from(PostLike).join(Post, Post.id == PostLike.post_id).where(Post.author_id == me.id))
    posts = db.scalar(select(func.count()).select_from(Post).where(Post.author_id == me.id))
    recent = db.scalars(
        select(Transaction)
        .where(Transaction.user_id == me.id, Transaction.kind == "received")
        .order_by(Transaction.created_at.desc())
        .limit(5)
    ).all()

    return {
        "today_cents": today_cents,
        "today_count": today_count,
        "yesterday_cents": yesterday_cents,
        "week_cents": week_cents,
        "week_count": week_count,
        "likes": likes,
        "posts": posts,
        "booking_requests": db.scalar(select(func.count()).select_from(Booking).where(Booking.host_id == me.id, Booking.status == "requested")),
        "recent": [TransactionOut.model_validate(t).model_dump(mode="json") for t in recent],
    }