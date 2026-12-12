"""Direct messages (DMs), message requests, blocking, reporting and bell notifications.

Rules:
- Anyone can message a host.
- A host can message a visitor only after that visitor has messaged them first.
- Visitor to visitor starts as a request: it waits in the other person's Requests until they accept.
- Blocked people can't message each other.
- Only chats between two visitors can have messages deleted or be cleared/deleted.
  Any chat with a host is kept as a record, so nobody can hide a scam.
"""

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from app.auth import current_user
from app.database import get_db
from app.models import Block, Conversation, Experience, HiddenMessage, Message, Notification, Post, Profile, Report
from app.routers.me import _get_or_create_profile
from app.schemas import (
    ChatOut,
    ChatSummary,
    ExperiencePreview,
    MessageIn,
    MessageOut,
    NotificationOut,
    PostPreview,
    ReportIn,
    UserSummary,
)

router = APIRouter(tags=["messages"])


# ---------- helpers ----------

def _pair(a: uuid.UUID, b: uuid.UUID) -> tuple[uuid.UUID, uuid.UUID]:
    return (a, b) if str(a) < str(b) else (b, a)


def find_conversation(db: Session, a: uuid.UUID, b: uuid.UUID, lock: bool = False) -> Conversation | None:
    first, second = _pair(a, b)
    query = select(Conversation).where(Conversation.user_a == first, Conversation.user_b == second)
    if lock:
        query = query.with_for_update()
    return db.scalars(query).first()


def is_blocked(db: Session, a: uuid.UUID, b: uuid.UUID) -> bool:
    return (
        db.scalar(
            select(func.count())
            .select_from(Block)
            .where(or_(and_(Block.blocker_id == a, Block.blocked_id == b), and_(Block.blocker_id == b, Block.blocked_id == a)))
        )
        > 0
    )


def can_message(db: Session, me: Profile, other: Profile, convo: Conversation | None) -> tuple[bool, str]:
    """Whether I may send a message to this person, and why not."""
    if is_blocked(db, me.id, other.id):
        return False, "You can't message this person."
    if convo is not None:
        if convo.status == "request" and convo.started_by != me.id:
            return False, "Accept the request to reply."
        return True, ""
    if other.role == "host":
        return True, ""
    if me.role == "host":
        return False, "Hosts can message visitors once the visitor has messaged them first."
    return True, ""  # visitor to visitor: becomes a request


def preview_post(post: Post | None) -> PostPreview | None:
    if post is None:
        return None
    return PostPreview(
        id=post.id,
        media_url=post.media_url,
        media_type=post.media_type,
        caption=post.caption[:140],
        author_name=post.author.full_name,
        author_verified=post.author.verification_status == "verified",
    )


def message_out(m: Message) -> MessageOut:
    if m.deleted:
        return MessageOut(id=m.id, sender_id=m.sender_id, deleted=True, body="", created_at=m.created_at)
    return MessageOut(
        id=m.id,
        sender_id=m.sender_id,
        body=m.body,
        post=preview_post(m.post),
        experience=ExperiencePreview.model_validate(m.experience) if m.experience else None,
        created_at=m.created_at,
    )


def deletable(me: Profile, other: Profile) -> bool:
    """Deleting is only for chats between two visitors."""
    return me.role == "visitor" and other.role == "visitor"


def _my_cleared_at(convo: Conversation, me_id: uuid.UUID):
    return convo.a_cleared_at if convo.user_a == me_id else convo.b_cleared_at


def _require_deletable(me: Profile, other: Profile) -> None:
    if not deletable(me, other):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Chats with hosts can't be deleted. This keeps everyone safe from scams.")


def _my_read_at(convo: Conversation, me_id: uuid.UUID):
    return convo.a_read_at if convo.user_a == me_id else convo.b_read_at


def _is_unread(convo: Conversation, me_id: uuid.UUID) -> bool:
    if convo.last_message_at is None or convo.last_sender_id == me_id:
        return False
    read_at = _my_read_at(convo, me_id)
    return read_at is None or convo.last_message_at > read_at


def send_message(db: Session, me: Profile, other: Profile, body: str = "", post: Post | None = None, experience: Experience | None = None) -> Message:
    """Sends one message, creating the chat if needed. Raises 403 if the rules don't allow it. Caller commits."""
    convo = find_conversation(db, me.id, other.id, lock=True)
    allowed, reason = can_message(db, me, other, convo)
    if not allowed:
        raise HTTPException(status.HTTP_403_FORBIDDEN, reason)

    if convo is None:
        first, second = _pair(me.id, other.id)
        visitor_to_visitor = me.role == "visitor" and other.role == "visitor"
        convo = Conversation(user_a=first, user_b=second, started_by=me.id, status="request" if visitor_to_visitor else "active")
        db.add(convo)
        db.flush()

    now = datetime.now(timezone.utc)
    message = Message(conversation_id=convo.id, sender_id=me.id, body=body.strip(), post=post, experience=experience)
    db.add(message)
    convo.last_message_at = now
    convo.last_sender_id = me.id
    convo.last_preview = (body.strip() or ("Shared a post" if post else "Asked about an experience"))[:120]
    convo.a_hidden = convo.b_hidden = False  # a new message brings a deleted chat back
    # Sending a message means I've read everything up to now
    if convo.user_a == me.id:
        convo.a_read_at = now
    else:
        convo.b_read_at = now
    return message


def _get_other(user_id: uuid.UUID, me: Profile, db: Session) -> Profile:
    other = db.get(Profile, user_id)
    if other is None or other.id == me.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Person not found")
    return other


# ---------- chats ----------

@router.get("/chats", response_model=list[ChatSummary])
def list_chats(box: str = "inbox", token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """box=inbox: my chats. box=requests: visitors waiting for me to accept."""
    me = _get_or_create_profile(token, db)
    convos = db.scalars(
        select(Conversation)
        .where(or_(Conversation.user_a == me.id, Conversation.user_b == me.id), Conversation.last_message_at.is_not(None))
        .order_by(Conversation.last_message_at.desc())
        .limit(100)
    ).all()
    blocked = set(db.scalars(select(Block.blocked_id).where(Block.blocker_id == me.id)).all())

    result = []
    for c in convos:
        other_id = c.user_b if c.user_a == me.id else c.user_a
        if other_id in blocked:
            continue
        request_to_me = c.status == "request" and c.started_by != me.id
        if (box == "requests") != request_to_me:
            continue
        if (c.a_hidden if c.user_a == me.id else c.b_hidden):
            continue  # I deleted this chat and nothing new has arrived since
        other = db.get(Profile, other_id)
        result.append(
            ChatSummary(
                other=UserSummary.model_validate(other),
                status=c.status,
                request_to_me=request_to_me,
                last_preview=c.last_preview,
                last_message_at=c.last_message_at,
                last_from_me=c.last_sender_id == me.id,
                unread=_is_unread(c, me.id),
            )
        )
    return result


@router.get("/chats/unread")
def unread_count(token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """Number of chats with new messages, plus waiting requests, for the badge on the chat icon."""
    me = _get_or_create_profile(token, db)
    convos = db.scalars(select(Conversation).where(or_(Conversation.user_a == me.id, Conversation.user_b == me.id))).all()
    blocked = set(db.scalars(select(Block.blocked_id).where(Block.blocker_id == me.id)).all())
    count = sum(1 for c in convos if _is_unread(c, me.id) and (c.user_b if c.user_a == me.id else c.user_a) not in blocked)
    return {"count": count}


@router.get("/chats/{user_id}", response_model=ChatOut)
def open_chat(user_id: uuid.UUID, after: datetime | None = None, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """The chat with one person. ?after= returns only newer messages (used to check for new ones)."""
    me = _get_or_create_profile(token, db)
    other = _get_other(user_id, me, db)
    convo = find_conversation(db, me.id, other.id)
    allowed, reason = can_message(db, me, other, convo)
    blocked_by_me = db.get(Block, (me.id, other.id)) is not None

    messages = []
    other_read_at = None
    if convo is not None:
        hidden = select(HiddenMessage.message_id).where(HiddenMessage.user_id == me.id)
        base = select(Message).where(Message.conversation_id == convo.id, Message.id.not_in(hidden))
        cleared = _my_cleared_at(convo, me.id)
        if cleared:
            base = base.where(Message.created_at > cleared)
        if after:
            query = base.where(Message.created_at > after).order_by(Message.created_at)
        else:
            query = base.order_by(Message.created_at.desc()).limit(100)
        rows = db.scalars(query).unique().all()
        messages = [message_out(m) for m in (rows if after else reversed(rows))]
        other_read_at = convo.b_read_at if convo.user_a == me.id else convo.a_read_at

    return ChatOut(
        other=UserSummary.model_validate(other),
        exists=convo is not None,
        status=convo.status if convo else None,
        request_to_me=bool(convo and convo.status == "request" and convo.started_by != me.id),
        can_send=allowed,
        reason=reason,
        blocked_by_me=blocked_by_me,
        can_delete=deletable(me, other),
        other_read_at=other_read_at,
        messages=messages,
    )


@router.post("/chats/{user_id}/messages", response_model=MessageOut, status_code=status.HTTP_201_CREATED)
def post_message(user_id: uuid.UUID, data: MessageIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    other = _get_other(user_id, me, db)
    post = db.get(Post, data.post_id) if data.post_id else None
    experience = db.get(Experience, data.experience_id) if data.experience_id else None
    if not data.body.strip() and post is None and experience is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Write a message first")
    message = send_message(db, me, other, data.body, post, experience)
    db.commit()
    db.refresh(message)
    return message_out(message)


@router.post("/chats/{user_id}/read", status_code=status.HTTP_204_NO_CONTENT)
def mark_read(user_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    convo = find_conversation(db, me.id, user_id)
    if convo is None:
        return
    now = datetime.now(timezone.utc)
    if convo.user_a == me.id:
        convo.a_read_at = now
    else:
        convo.b_read_at = now
    db.commit()


@router.post("/chats/{user_id}/accept", status_code=status.HTTP_204_NO_CONTENT)
def accept_request(user_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    convo = find_conversation(db, me.id, user_id)
    if convo is None or convo.status != "request" or convo.started_by == me.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Request not found")
    convo.status = "active"
    db.commit()


@router.delete("/chats/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_chat(user_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """Declining a request removes it. Otherwise (visitors only) the chat disappears for me; the other person keeps theirs."""
    me = _get_or_create_profile(token, db)
    other = _get_other(user_id, me, db)
    convo = find_conversation(db, me.id, user_id)
    if convo is None:
        return
    if convo.status == "request" and convo.started_by != me.id:
        db.delete(convo)
        db.commit()
        return
    _require_deletable(me, other)
    _clear_for_me(convo, me.id)
    if convo.user_a == me.id:
        convo.a_hidden = True
    else:
        convo.b_hidden = True
    db.commit()


def _clear_for_me(convo: Conversation, me_id: uuid.UUID) -> None:
    now = datetime.now(timezone.utc)
    if convo.user_a == me_id:
        convo.a_cleared_at = convo.a_read_at = now
    else:
        convo.b_cleared_at = convo.b_read_at = now


@router.post("/chats/{user_id}/clear", status_code=status.HTTP_204_NO_CONTENT)
def clear_chat(user_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """Empties the chat for me only (visitors only). The chat stays in my list."""
    me = _get_or_create_profile(token, db)
    other = _get_other(user_id, me, db)
    _require_deletable(me, other)
    convo = find_conversation(db, me.id, user_id)
    if convo is not None:
        _clear_for_me(convo, me.id)
        db.commit()


@router.delete("/chats/{user_id}/messages/{message_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_message(
    user_id: uuid.UUID,
    message_id: uuid.UUID,
    everyone: bool = False,
    token: dict = Depends(current_user),
    db: Session = Depends(get_db),
):
    """Visitors only. everyone=true removes my own message for both people; otherwise it's hidden just for me."""
    me = _get_or_create_profile(token, db)
    other = _get_other(user_id, me, db)
    _require_deletable(me, other)
    convo = find_conversation(db, me.id, user_id)
    message = db.get(Message, message_id)
    if convo is None or message is None or message.conversation_id != convo.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Message not found")

    if everyone:
        if message.sender_id != me.id:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "You can only delete your own messages for everyone")
        message.deleted = True
        message.body = ""
        message.post_id = None
        message.experience_id = None
        latest = db.scalars(select(Message).where(Message.conversation_id == convo.id).order_by(Message.created_at.desc()).limit(1)).first()
        if latest is not None and latest.id == message.id:
            convo.last_preview = "Message deleted"
    elif db.get(HiddenMessage, (message.id, me.id)) is None:
        db.add(HiddenMessage(message_id=message.id, user_id=me.id))
    db.commit()


@router.post("/chats/{user_id}/block", status_code=status.HTTP_204_NO_CONTENT)
def block(user_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    _get_other(user_id, me, db)
    if db.get(Block, (me.id, user_id)) is None:
        db.add(Block(blocker_id=me.id, blocked_id=user_id))
        db.commit()


@router.delete("/chats/{user_id}/block", status_code=status.HTTP_204_NO_CONTENT)
def unblock(user_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    existing = db.get(Block, (me.id, user_id))
    if existing:
        db.delete(existing)
        db.commit()


@router.post("/chats/{user_id}/report", status_code=status.HTTP_201_CREATED)
def report(user_id: uuid.UUID, data: ReportIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    _get_other(user_id, me, db)
    db.add(Report(reporter_id=me.id, reported_id=user_id, reason=data.reason.strip()))
    db.commit()
    return {"ok": True}


# ---------- bell notifications ----------

@router.get("/notifications", response_model=list[NotificationOut])
def list_notifications(token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    rows = db.scalars(
        select(Notification).where(Notification.user_id == me.id).order_by(Notification.created_at.desc()).limit(50)
    ).unique().all()
    return [
        NotificationOut(
            id=n.id,
            kind=n.kind,
            text=n.text,
            actor=UserSummary.model_validate(n.actor) if n.actor else None,
            post=preview_post(n.post),
            read=n.read,
            created_at=n.created_at,
        )
        for n in rows
    ]


@router.get("/notifications/unread")
def unread_notifications(token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    count = db.scalar(select(func.count()).select_from(Notification).where(Notification.user_id == me.id, Notification.read.is_(False)))
    return {"count": count}


@router.post("/notifications/read", status_code=status.HTTP_204_NO_CONTENT)
def read_notifications(token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    for n in db.scalars(select(Notification).where(Notification.user_id == me.id, Notification.read.is_(False))).unique().all():
        n.read = True
    db.commit()