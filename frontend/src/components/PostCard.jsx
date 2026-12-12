import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Heart, MessageCircle, Send, BadgeCheck, Ellipsis, Trash2, MessageSquareText } from "lucide-react";
import Avatar from "./Avatar.jsx";
import RichText from "./RichText.jsx";
import CommentsSheet from "./CommentsSheet.jsx";
import ShareSheet from "./ShareSheet.jsx";
import { api } from "../lib/api.js";
import { sized } from "../lib/upload.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { rand, timeAgo } from "../utils/format.js";

// One post in the feed: photo or video, like (tap the heart or double-tap the photo), comments, share.
export default function PostCard({ post, onDeleted }) {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [liked, setLiked] = useState(post.liked_by_me);
  const [likes, setLikes] = useState(post.like_count);
  const [comments, setComments] = useState(post.comment_count);
  const [burst, setBurst] = useState(0);
  const [sheet, setSheet] = useState(null); // null | comments | share | menu
  const lastTap = useRef(0);

  const author = post.author;
  const place = [author.community, author.province].filter(Boolean).join(", ");
  const mine = profile?.id === author.id;

  async function toggleLike(forceLike = false) {
    if (forceLike && liked) return;
    const next = forceLike ? true : !liked;
    // Update the screen first, then tell the server; undo if it fails
    setLiked(next);
    setLikes((n) => n + (next ? 1 : -1));
    try {
      await api(`/posts/${post.id}/like`, { method: next ? "POST" : "DELETE" });
    } catch {
      setLiked(!next);
      setLikes((n) => n + (next ? -1 : 1));
    }
  }

  function onMediaTap() {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      setBurst((b) => b + 1);
      toggleLike(true);
    }
    lastTap.current = now;
  }

  async function remove() {
    setSheet(null);
    try {
      await api(`/posts/${post.id}`, { method: "DELETE" });
      toast({ title: "Post deleted" });
      onDeleted?.(post.id);
    } catch (err) {
      toast({ title: "Couldn't delete", detail: err.message });
    }
  }

  return (
    <article className="post">
      <div className="post-head">
        <Avatar name={author.full_name} url={author.avatar_url} size={40} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="post-name">
            {author.full_name}
            {author.verification_status === "verified" && <BadgeCheck size={16} fill="#2F5D46" color="#FFFFFF" aria-label="Verified host" />}
          </div>
          <div className="post-place">{[place, timeAgo(post.created_at)].filter(Boolean).join(" · ")}</div>
        </div>
        {mine && (
          <button type="button" className="icon-btn" aria-label="Post options" onClick={() => setSheet("menu")}>
            <Ellipsis size={20} />
          </button>
        )}
      </div>

      <div className="post-media" onClick={onMediaTap}>
        {post.media_type === "video" ? (
          <video src={post.media_url} controls playsInline preload="metadata" />
        ) : (
          <img src={sized(post.media_url, 900)} alt={post.caption ? post.caption.slice(0, 80) : `Post by ${author.full_name}`} loading="lazy" />
        )}
        {burst > 0 && (
          <span key={burst} className="heart-burst" aria-hidden="true">
            <Heart size={96} fill="#FFFFFF" color="#FFFFFF" />
          </span>
        )}
        {post.experience && <span className="tag-chip">{post.experience.category}</span>}
      </div>

      <div className="post-actions">
        <button type="button" className={`icon-btn like-btn ${liked ? "liked" : ""}`} aria-label={liked ? "Unlike" : "Like"} aria-pressed={liked} onClick={() => toggleLike()}>
          <Heart size={24} fill={liked ? "currentColor" : "none"} />
        </button>
        <button type="button" className="icon-btn" aria-label="Comments" onClick={() => setSheet("comments")}>
          <MessageCircle size={24} />
        </button>
        <button type="button" className="icon-btn" aria-label="Share" onClick={() => setSheet("share")}>
          <Send size={24} />
        </button>
        <div style={{ flex: 1 }} />
        {!mine && (
          <button type="button" className="msg-host-btn" onClick={() => navigate(`/messages/${author.id}?post=${post.id}`)}>
            <MessageSquareText size={16} />
            Message
          </button>
        )}
        {post.experience && post.experience.status === "live" && profile?.role === "visitor" && (
          <button type="button" className="book-btn" onClick={() => toast({ title: post.experience.title, detail: "Booking opens in the next update" })}>
            Book · {rand(post.experience.price)}
          </button>
        )}
      </div>

      <div className="post-caption">
        {likes > 0 && (
          <div style={{ fontWeight: 600, marginBottom: 4 }}>
            {likes} {likes === 1 ? "like" : "likes"}
          </div>
        )}
        {post.caption && (
          <div>
            <b>{author.full_name}</b> <RichText text={post.caption} mentions={post.mentions} />
          </div>
        )}
        {comments > 0 && (
          <button type="button" className="view-comments" onClick={() => setSheet("comments")}>
            View {comments === 1 ? "1 comment" : `all ${comments} comments`}
          </button>
        )}
        {post.experience && (
          <Link to={profile?.role === "host" ? "/host/listings" : "/visitor/explore"} className="post-exp-link">
            {post.experience.title}
          </Link>
        )}
      </div>

      {sheet === "comments" && <CommentsSheet post={post} onClose={() => setSheet(null)} onCountChange={setComments} />}
      {sheet === "share" && <ShareSheet post={post} onClose={() => setSheet(null)} />}
      {sheet === "menu" && (
        <div className="sheet-backdrop" onClick={() => setSheet(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <button type="button" className="btn-light" style={{ color: "#C0392B" }} onClick={remove}>
              <Trash2 size={18} />
              Delete post
            </button>
            <button type="button" className="btn-danger-text" style={{ color: "var(--text-muted)" }} onClick={() => setSheet(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </article>
  );
}