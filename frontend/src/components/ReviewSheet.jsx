import { useState } from "react";
import BottomSheet from "./BottomSheet.jsx";
import { StarPicker } from "./Stars.jsx";
import { api } from "../lib/api.js";
import { useToast } from "../context/ToastContext.jsx";

// Rate a visit after it happened. One review per booking.
export default function ReviewSheet({ booking, onClose, onDone }) {
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (!rating) {
      setError("Tap a star first");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await api(`/bookings/${booking.id}/review`, { method: "POST", body: { rating, comment } });
      toast({ title: "Thanks for your review", detail: `It helps ${booking.host.full_name.split(" ")[0]} and other visitors` });
      onDone(rating);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <BottomSheet title="Rate your visit" onClose={onClose}>
      <div style={{ textAlign: "center" }}>
        <b>{booking.experience.title}</b>
        <div className="mention-role">with {booking.host.full_name}</div>
      </div>
      <StarPicker value={rating} onChange={setRating} />
      <div className="field">
        <label htmlFor="rv-comment">
          Tell others about it <span className="optional">(optional)</span>
        </label>
        <textarea
          id="rv-comment"
          className="review-textarea"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={600}
          placeholder="What did you enjoy? What should others know?"
        />
      </div>
      {error && (
        <div className="form-message error" role="alert">
          {error}
        </div>
      )}
      <button type="button" className="btn-primary" disabled={saving} aria-busy={saving} onClick={submit}>
        {saving && <span className="spinner" aria-hidden="true" />}
        {saving ? "Sending..." : "Post review"}
      </button>
    </BottomSheet>
  );
}