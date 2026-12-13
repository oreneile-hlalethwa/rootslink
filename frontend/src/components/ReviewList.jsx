import Avatar from "./Avatar.jsx";
import { Stars } from "./Stars.jsx";
import { timeAgo } from "../utils/format.js";

// Star summary: big average and a bar per star level
export function ReviewSummary({ page }) {
  const max = Math.max(1, ...Object.values(page.stars || {}));
  return (
    <div className="review-summary">
      <div className="review-avg">
        <b>{page.rating ? page.rating.toFixed(1) : "New"}</b>
        <Stars value={page.rating || 0} size={14} />
        <span>
          {page.count} review{page.count === 1 ? "" : "s"}
        </span>
      </div>
      <div className="review-bars">
        {[5, 4, 3, 2, 1].map((n) => (
          <div key={n}>
            <span>{n}</span>
            <div className="progress-line">
              <div style={{ width: `${((page.stars?.[n] || 0) / max) * 100}%`, background: "var(--ochre)" }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// One review, with the host's reply under it. `children` is for the host's reply form.
export function ReviewItem({ review: r, showExperience = false, hostName, children }) {
  return (
    <article className="review-item">
      <div className="review-head">
        <Avatar name={r.visitor_name} url={r.visitor_avatar} size={36} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <b>{r.visitor_name}</b>
          <span className="mention-role">
            {timeAgo(r.created_at)}
            {showExperience && ` · ${r.experience_title}`}
          </span>
        </span>
        <Stars value={r.rating} size={13} />
      </div>
      {r.comment && <p className="review-text">{r.comment}</p>}
      {r.reply && !children && (
        <div className="review-reply">
          <b>Reply from {hostName || "the host"}</b>
          <p>{r.reply}</p>
        </div>
      )}
      {children}
    </article>
  );
}