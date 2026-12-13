import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Heart, MessageCircle, AtSign, Send, Wallet, CalendarCheck, Star } from "lucide-react";
import BottomSheet from "./BottomSheet.jsx";
import Avatar from "./Avatar.jsx";
import { api } from "../lib/api.js";
import { sized } from "../lib/upload.js";
import { useAuth } from "../context/AuthContext.jsx";
import { timeAgo } from "../utils/format.js";

const ICONS = { like: Heart, comment: MessageCircle, mention: AtSign, share: Send, payment: Wallet, booking: CalendarCheck, review: Star, review_reply: MessageCircle };

// The bell: likes, comments, tags, shared posts and payments. Opening it marks them as read.
export default function InboxSheet({ onClose }) {
  const navigate = useNavigate();
  const { role } = useAuth();
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/notifications")
      .then((list) => {
        setItems(list);
        api("/notifications/read", { method: "POST" }).catch(() => {});
      })
      .catch((err) => setError(err.message));
  }, []);

  function open(n) {
    onClose();
    if (n.post) navigate(`/post/${n.post.id}`);
    else if (n.kind === "payment") navigate(`/${role}/wallet`);
    else if (n.kind === "booking") navigate(role === "host" ? "/host/bookings" : "/visitor/trips");
    else if (n.kind === "review") navigate("/host/reviews");
    else if (n.kind === "review_reply") navigate("/visitor/trips");
  }

  return (
    <BottomSheet title="Notifications" onClose={onClose}>
      {error && <div className="form-message error">{error}</div>}
      {items === null && !error && <div className="empty-state">Loading...</div>}
      {items?.length === 0 && <div className="empty-state">Nothing yet. Likes, comments, tags, shared posts and payments show up here.</div>}
      <div className="inbox-list">
        {items?.map((n) => {
          const Icon = ICONS[n.kind] || Heart;
          return (
            <button key={n.id} type="button" className={`inbox-row ${n.read ? "" : "unseen"}`} onClick={() => open(n)}>
              <span className="notif-avatar">
                <Avatar name={n.actor?.full_name || "RootsLink"} url={n.actor?.avatar_url} size={42} />
                <span className={`notif-kind ${n.kind}`}>
                  <Icon size={11} strokeWidth={3} />
                </span>
              </span>
              <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                <span className="comment-body">{n.text}</span>
                <span className="comment-time">{timeAgo(n.created_at)}</span>
              </span>
              {n.post && n.post.media_type === "image" && <img className="inbox-thumb" src={sized(n.post.media_url, 120)} alt="" />}
              {n.post && n.post.media_type === "video" && <video className="inbox-thumb" src={n.post.media_url} muted playsInline preload="metadata" />}
            </button>
          );
        })}
      </div>
    </BottomSheet>
  );
}