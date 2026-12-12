"""Creates bell notifications. Used by posts, comments, sharing and payments."""

import uuid

from sqlalchemy.orm import Session

from app.models import Notification


def notify(db: Session, user_id: uuid.UUID, actor_id: uuid.UUID | None, kind: str, text: str, post_id: uuid.UUID | None = None) -> None:
    """Adds a notification for user_id. Never notifies people about their own actions. Caller commits."""
    if actor_id is not None and user_id == actor_id:
        return
    db.add(Notification(user_id=user_id, actor_id=actor_id, kind=kind, text=text[:200], post_id=post_id))