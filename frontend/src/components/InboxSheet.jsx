import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import BottomSheet from "./BottomSheet.jsx";
import Avatar from "./Avatar.jsx";
import { api } from "../lib/api.js";
import { sized } from "../lib/upload.js";
import { timeAgo } from "../utils/format.js";

// Posts other people sent you. Opening it marks them as seen.
export default function InboxSheet({ onClose }) {
  const navigate = useNavigate();
  const [shares, setShares] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/shares")
      .then((list) => {
        setShares(list);
        api("/shares/seen", { method: "POST" }).catch(() => {});
      })
      .catch((err) => setError(err.message));
  }, []);

  return (
    <BottomSheet title="Shared with you" onClose={onClose}>
      {error && <div className="form-message error">{error}</div>}
      {shares === null && !error && <div className="empty-state">Loading...</div>}
      {shares?.length === 0 && <div className="empty-state">Nothing yet. When someone shares a post with you, it shows up here.</div>}
      <div className="inbox-list">
        {shares?.map((s) => (
          <button key={s.id} type="button" className={`inbox-row ${s.seen ? "" : "unseen"}`} onClick={() => navigate(`/post/${s.post.id}`)}>
            <Avatar name={s.sender.full_name} url={s.sender.avatar_url} size={40} />
            <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
              <span className="comment-body">
                <b>{s.sender.full_name}</b> sent you a post by {s.post.author.full_name}
              </span>
              <span className="comment-time">{timeAgo(s.created_at)}</span>
            </span>
            {s.post.media_type === "image" ? (
              <img className="inbox-thumb" src={sized(s.post.media_url, 120)} alt="" />
            ) : (
              <video className="inbox-thumb" src={s.post.media_url} muted playsInline preload="metadata" />
            )}
          </button>
        ))}
      </div>
    </BottomSheet>
  );
}