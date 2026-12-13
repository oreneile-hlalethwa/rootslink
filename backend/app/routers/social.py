"""Uploads (Cloudinary signatures), posts, likes, comments, user search and in-app sharing."""

import hashlib
import time
import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.auth import current_user
from app.config import settings
from app.database import get_db
from app.models import Comment, Experience, Post, PostLike, Profile, Share
from app.notify import notify
from app.routers.me import _get_or_create_profile
from app.routers.messages import send_message
from app.schemas import (
    CommentIn,
    CommentOut,
    PostIn,
    PostOut,
    ShareIn,
    ShareOut,
    UploadSignIn,
    UploadSignOut,
    UserSummary,
)

router = APIRouter(tags=["social"])


# ---------- uploads ----------

def cloudinary_ready() -> bool:
    return bool(settings.cloudinary_cloud_name and settings.cloudinary_api_key and settings.cloudinary_api_secret)


def is_our_media(url: str | None) -> bool:
    """Only accept files uploaded to our own Cloudinary account, never any link from the internet."""
    if not url:
        return False
    return url.startswith(f"https://res.cloudinary.com/{settings.cloudinary_cloud_name}/") and "/rootslink/" in url


@router.post("/uploads/sign", response_model=UploadSignOut)
def sign_upload(data: UploadSignIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """Gives the browser a short-lived signature so it can upload straight to Cloudinary.
    The API secret never leaves the server."""
    me = _get_or_create_profile(token, db)
    if not cloudinary_ready():
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Uploads aren't set up yet")
    if data.kind in ("post", "experience", "audio") and me.role != "host":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only hosts can upload this")

    folder = f"rootslink/{'audio' if data.kind == 'audio' else data.kind + 's'}/{me.id}"
    timestamp = int(time.time())
    to_sign = f"folder={folder}&timestamp={timestamp}{settings.cloudinary_api_secret}"
    return UploadSignOut(
        cloud_name=settings.cloudinary_cloud_name,
        api_key=settings.cloudinary_api_key,
        timestamp=timestamp,
        folder=folder,
        signature=hashlib.sha1(to_sign.encode()).hexdigest(),
    )


# ---------- helpers ----------

def _posts_out(posts: list[Post], me: Profile, db: Session) -> list[PostOut]:
    """Adds like and comment counts, and whether I liked each post, in two queries."""
    ids = [p.id for p in posts]
    if not ids:
        return []
    likes = dict(db.execute(select(PostLike.post_id, func.count()).where(PostLike.post_id.in_(ids)).group_by(PostLike.post_id)).all())
    comments = dict(db.execute(select(Comment.post_id, func.count()).where(Comment.post_id.in_(ids)).group_by(Comment.post_id)).all())
    mine = set(db.scalars(select(PostLike.post_id).where(PostLike.post_id.in_(ids), PostLike.user_id == me.id)).all())
    return [
        PostOut(
            id=p.id,
            author=UserSummary.model_validate(p.author),
            caption=p.caption,
            mentions=p.mentions or [],
            media_url=p.media_url,
            media_type=p.media_type,
            experience=p.experience,
            like_count=likes.get(p.id, 0),
            comment_count=comments.get(p.id, 0),
            liked_by_me=p.id in mine,
            created_at=p.created_at,
        )
        for p in posts
    ]


def _get_post(post_id: uuid.UUID, db: Session) -> Post:
    post = db.get(Post, post_id)
    if post is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Post not found")
    return post


# ---------- posts ----------

@router.get("/posts", response_model=list[PostOut])
def feed(
    author_id: uuid.UUID | None = None,
    before: datetime | None = None,
    limit: int = Query(default=20, ge=1, le=50),
    token: dict = Depends(current_user),
    db: Session = Depends(get_db),
):
    """Newest posts first. ?author_id= for one host's posts, ?before= to load older ones."""
    me = _get_or_create_profile(token, db)
    query = select(Post).order_by(Post.created_at.desc()).limit(limit)
    if author_id:
        query = query.where(Post.author_id == author_id)
    if before:
        query = query.where(Post.created_at < before)
    return _posts_out(list(db.scalars(query).unique().all()), me, db)


@router.get("/posts/{post_id}", response_model=PostOut)
def read_post(post_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    return _posts_out([_get_post(post_id, db)], me, db)[0]


@router.post("/posts", response_model=PostOut, status_code=status.HTTP_201_CREATED)
def create_post(data: PostIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    if me.role != "host":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only hosts can post")
    if not is_our_media(data.media_url):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Upload the photo or video in the app first")
    if data.experience_id:
        exp = db.get(Experience, data.experience_id)
        if exp is None or exp.host_id != me.id:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Choose one of your own experiences")
    post = Post(
        author_id=me.id,
        caption=data.caption.strip(),
        mentions=[m.model_dump(mode="json") for m in data.mentions],
        media_url=data.media_url,
        media_type=data.media_type,
        experience_id=data.experience_id,
    )
    db.add(post)
    db.flush()
    for m in data.mentions:
        notify(db, m.id, me.id, "mention", f"{me.full_name} tagged you in a post", post.id)
    db.commit()
    db.refresh(post)
    return _posts_out([post], me, db)[0]


@router.delete("/posts/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_post(post_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    post = _get_post(post_id, db)
    if post.author_id != me.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Post not found")
    db.delete(post)
    db.commit()


# ---------- likes ----------

@router.post("/posts/{post_id}/like", status_code=status.HTTP_204_NO_CONTENT)
def like(post_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    post = _get_post(post_id, db)
    if db.get(PostLike, (post_id, me.id)) is None:
        db.add(PostLike(post_id=post_id, user_id=me.id))
        notify(db, post.author_id, me.id, "like", f"{me.full_name} liked your post", post.id)
        db.commit()


@router.delete("/posts/{post_id}/like", status_code=status.HTTP_204_NO_CONTENT)
def unlike(post_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    existing = db.get(PostLike, (post_id, me.id))
    if existing:
        db.delete(existing)
        db.commit()


# ---------- comments ----------

@router.get("/posts/{post_id}/comments", response_model=list[CommentOut])
def list_comments(post_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    _get_or_create_profile(token, db)
    _get_post(post_id, db)
    return db.scalars(select(Comment).where(Comment.post_id == post_id).order_by(Comment.created_at)).unique().all()


@router.post("/posts/{post_id}/comments", response_model=CommentOut, status_code=status.HTTP_201_CREATED)
def add_comment(post_id: uuid.UUID, data: CommentIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    post = _get_post(post_id, db)
    body = data.body.strip()
    if not body:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Write something first")
    comment = Comment(post_id=post_id, author_id=me.id, body=body, mentions=[m.model_dump(mode="json") for m in data.mentions])
    db.add(comment)
    notify(db, post.author_id, me.id, "comment", f"{me.full_name} commented: {body[:80]}", post.id)
    for m in data.mentions:
        if m.id != post.author_id:
            notify(db, m.id, me.id, "mention", f"{me.full_name} tagged you in a comment", post.id)
    db.commit()
    db.refresh(comment)
    return comment


@router.delete("/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_comment(comment_id: uuid.UUID, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """The comment's author or the post's owner can remove it."""
    me = _get_or_create_profile(token, db)
    comment = db.get(Comment, comment_id)
    if comment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Comment not found")
    post = db.get(Post, comment.post_id)
    if me.id not in (comment.author_id, post.author_id):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "You can't remove this comment")
    db.delete(comment)
    db.commit()


# ---------- people search and sharing ----------

@router.get("/users/search", response_model=list[UserSummary])
def search_users(q: str = Query(min_length=1, max_length=60), token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """Names that match as you type, for sharing and @mentions. Never returns emails or phone numbers."""
    me = _get_or_create_profile(token, db)
    pattern = "%" + q.strip().replace("\\", "").replace("%", "").replace("_", "") + "%"
    return db.scalars(
        select(Profile)
        .where(Profile.full_name.ilike(pattern), Profile.id != me.id, Profile.full_name != "")
        .order_by(case((Profile.role == "host", 0), else_=1), Profile.full_name)
        .limit(10)
    ).all()


@router.post("/posts/{post_id}/share", status_code=status.HTTP_201_CREATED)
def share_post(post_id: uuid.UUID, data: ShareIn, token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """Sends the post into each person's chat (DM) and adds a bell notification.
    Says who it reached and who it couldn't (for example, a host sharing to a visitor who never messaged them)."""
    me = _get_or_create_profile(token, db)
    post = _get_post(post_id, db)
    sent, skipped = [], []
    for user_id in dict.fromkeys(data.to_user_ids):
        other = db.get(Profile, user_id)
        if other is None or other.id == me.id:
            continue
        try:
            with db.begin_nested():  # if one person can't receive it, the others still do
                send_message(db, me, other, post=post)
                db.add(Share(post_id=post.id, from_id=me.id, to_id=other.id))
                notify(db, other.id, me.id, "share", f"{me.full_name} sent you a post", post.id)
            sent.append(other.full_name)
        except HTTPException as err:
            skipped.append({"name": other.full_name, "reason": err.detail})
    db.commit()
    return {"sent": sent, "skipped": skipped}


@router.get("/shares", response_model=list[ShareOut])
def my_shares(token: dict = Depends(current_user), db: Session = Depends(get_db)):
    """Posts other people sent me, newest first."""
    me = _get_or_create_profile(token, db)
    shares = db.scalars(select(Share).where(Share.to_id == me.id).order_by(Share.created_at.desc()).limit(30)).unique().all()
    posts = {p.id: p for p in _posts_out([s.post for s in shares], me, db)}
    return [
        ShareOut(id=s.id, sender=UserSummary.model_validate(s.sender), post=posts[s.post_id], seen=s.seen, created_at=s.created_at)
        for s in shares
    ]


@router.get("/shares/unseen")
def unseen_shares(token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    count = db.scalar(select(func.count()).select_from(Share).where(Share.to_id == me.id, Share.seen.is_(False)))
    return {"count": count}


@router.post("/shares/seen", status_code=status.HTTP_204_NO_CONTENT)
def mark_seen(token: dict = Depends(current_user), db: Session = Depends(get_db)):
    me = _get_or_create_profile(token, db)
    for s in db.scalars(select(Share).where(Share.to_id == me.id, Share.seen.is_(False))).unique().all():
        s.seen = True
    db.commit()