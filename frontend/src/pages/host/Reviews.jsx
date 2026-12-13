import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Star } from "lucide-react";
import PageHeader from "../../components/PageHeader.jsx";
import { ReviewItem, ReviewSummary } from "../../components/ReviewList.jsx";
import { api } from "../../lib/api.js";
import { useToast } from "../../context/ToastContext.jsx";

function ReplyBox({ review, onSaved }) {
  const toast = useToast();
  const [editing, setEditing] = useState(!review.reply);
  const [text, setText] = useState(review.reply || "");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!text.trim()) return;
    setSaving(true);
    try {
      const updated = await api(`/reviews/${review.id}/reply`, { method: "PUT", body: { reply: text } });
      onSaved(updated);
      setEditing(false);
      toast({ title: review.reply ? "Reply updated" : "Reply posted", detail: "Visitors see it under the review" });
    } catch (err) {
      toast({ title: "Couldn't save reply", detail: err.message });
    }
    setSaving(false);
  }

  if (!editing) {
    return (
      <div className="review-reply">
        <b>Your reply</b>
        <p>{review.reply}</p>
        <button type="button" className="link" style={{ border: 0, background: "none", padding: 0, fontSize: 13 }} onClick={() => setEditing(true)}>
          Edit reply
        </button>
      </div>
    );
  }

  return (
    <div className="reply-form">
      <textarea
        className="review-textarea"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={400}
        placeholder={`Thank ${review.visitor_name.split(" ")[0]} or answer what they said`}
        aria-label={`Reply to ${review.visitor_name}`}
      />
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        {review.reply && (
          <button type="button" className="btn-light" onClick={() => setEditing(false)}>
            Cancel
          </button>
        )}
        <button type="button" className="btn-dark" disabled={saving || !text.trim()} onClick={save}>
          {saving ? "Posting..." : "Post reply"}
        </button>
      </div>
    </div>
  );
}

// Every review across the host's experiences, newest first, each with a public reply
export default function HostReviews() {
  const navigate = useNavigate();
  const [page, setPage] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/host/reviews")
      .then(setPage)
      .catch((err) => setError(err.message));
  }, []);

  const replace = (updated) => setPage((p) => ({ ...p, reviews: p.reviews.map((r) => (r.id === updated.id ? updated : r)) }));
  const waiting = page?.reviews.filter((r) => !r.reply).length || 0;

  return (
    <div className="screen">
      <PageHeader title="Reviews" onBack={() => navigate(-1)} />
      <main className="screen-body host-body" style={{ gap: 14 }}>
        {error && <div className="form-message error">{error}</div>}
        {page === null && !error && <div className="empty-state">Loading...</div>}
        {page?.count === 0 && (
          <div className="empty-state">
            <Star size={28} />
            <br />
            No reviews yet. After a confirmed visit, visitors can rate it from My trips.
          </div>
        )}
        {page?.count > 0 && (
          <>
            <section className="card">
              <ReviewSummary page={page} />
            </section>
            {waiting > 0 && (
              <div className="earn-note">
                <Star size={18} style={{ flexShrink: 0 }} />
                <span>
                  {waiting} review{waiting > 1 ? "s" : ""} waiting for your reply. A short thank you shows visitors you care.
                </span>
              </div>
            )}
            {page.reviews.map((r) => (
              <ReviewItem key={r.id} review={r} showExperience>
                <ReplyBox review={r} onSaved={replace} />
              </ReviewItem>
            ))}
          </>
        )}
      </main>
    </div>
  );
}