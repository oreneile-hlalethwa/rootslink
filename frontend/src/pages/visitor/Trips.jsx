import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../../components/PageHeader.jsx";
import BottomNav from "../../components/BottomNav.jsx";
import BookingCard from "../../components/BookingCard.jsx";
import { api } from "../../lib/api.js";
import { useToast } from "../../context/ToastContext.jsx";
import { money } from "../../utils/format.js";

const todayIso = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD

// Visitor's bookings: upcoming first, then past and cancelled ones
export default function Trips() {
  const navigate = useNavigate();
  const toast = useToast();
  const [bookings, setBookings] = useState(null);
  const [tab, setTab] = useState("upcoming");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api("/bookings/mine")
      .then(setBookings)
      .catch((err) => setError(err.message));
  }, []);

  useEffect(load, [load]);

  async function cancel(b) {
    try {
      const updated = await api(`/bookings/${b.id}/cancel`, { method: "POST" });
      toast({ amount: money(updated.total_cents, { sign: true }), title: "Request cancelled", detail: "Refunded in full" });
      load();
    } catch (err) {
      toast({ title: "Couldn't cancel", detail: err.message });
    }
  }

  const today = todayIso();
  const upcoming = (bookings || [])
    .filter((b) => ["requested", "confirmed"].includes(b.status) && b.date >= today)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const past = (bookings || []).filter((b) => !upcoming.includes(b));
  const list = tab === "upcoming" ? upcoming : past;

  return (
    <div className="screen">
      <PageHeader title="My trips" onBack={() => navigate(-1)} />
      <main className="screen-body host-body">
        <div className="msg-tabs" role="tablist" style={{ padding: 0 }}>
          <button type="button" role="tab" aria-selected={tab === "upcoming"} className={tab === "upcoming" ? "on" : ""} onClick={() => setTab("upcoming")}>
            Upcoming{upcoming.length > 0 && <span className="tab-count">{upcoming.length}</span>}
          </button>
          <button type="button" role="tab" aria-selected={tab === "past"} className={tab === "past" ? "on" : ""} onClick={() => setTab("past")}>
            Past and cancelled
          </button>
        </div>

        {error && <div className="form-message error">{error}</div>}
        {bookings === null && !error && <div className="empty-state">Loading your trips...</div>}
        {bookings && list.length === 0 && (
          <div className="empty-state">
            {tab === "upcoming" ? "No trips yet. Find an experience and book a date." : "Nothing here yet."}
            {tab === "upcoming" && (
              <button type="button" className="btn-light" style={{ marginTop: 12 }} onClick={() => navigate("/visitor/explore")}>
                Explore experiences
              </button>
            )}
          </div>
        )}

        {list.map((b) => (
          <BookingCard key={b.id} booking={b} side="visitor">
            {b.status === "requested" && (
              <button type="button" className="btn-light" onClick={() => cancel(b)}>
                Cancel request
              </button>
            )}
          </BookingCard>
        ))}
      </main>
      <BottomNav role="visitor" />
    </div>
  );
}