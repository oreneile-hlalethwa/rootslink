import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../../components/PageHeader.jsx";
import BottomNav from "../../components/BottomNav.jsx";
import BookingCard from "../../components/BookingCard.jsx";
import { api } from "../../lib/api.js";
import { useToast } from "../../context/ToastContext.jsx";
import { money } from "../../utils/format.js";

const todayIso = () => new Date().toLocaleDateString("en-CA");

// Host's bookings: requests to answer, upcoming confirmed visits, and the rest
export default function HostBookings() {
  const navigate = useNavigate();
  const toast = useToast();
  const [bookings, setBookings] = useState(null);
  const [tab, setTab] = useState("requests");
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api("/bookings/host")
      .then(setBookings)
      .catch((err) => setError(err.message));
  }, []);

  useEffect(load, [load]);

  async function answer(b, action) {
    setBusy(b.id);
    try {
      await api(`/bookings/${b.id}/${action}`, { method: "POST" });
      if (action === "accept") {
        toast({ amount: money(Math.round(b.subtotal_cents * 0.95), { sign: true }), title: "Booking confirmed", detail: `${b.visitor.full_name} · after the 5% RootsLink fee` });
      } else {
        toast({ title: "Booking declined", detail: `${b.visitor.full_name} has been refunded` });
      }
      load();
    } catch (err) {
      toast({ title: "Couldn't update", detail: err.message });
    } finally {
      setBusy(null);
    }
  }

  const today = todayIso();
  const all = bookings || [];
  const requests = all.filter((b) => b.status === "requested");
  const upcoming = all.filter((b) => b.status === "confirmed" && b.date >= today);
  const other = all.filter((b) => !requests.includes(b) && !upcoming.includes(b)).reverse();
  const list = tab === "requests" ? requests : tab === "upcoming" ? upcoming : other;

  return (
    <div className="screen">
      <PageHeader title="Bookings" onBack={() => navigate(-1)} />
      <main className="screen-body host-body">
        <div className="msg-tabs" role="tablist" style={{ padding: 0 }}>
          <button type="button" role="tab" aria-selected={tab === "requests"} className={tab === "requests" ? "on" : ""} onClick={() => setTab("requests")}>
            Requests{requests.length > 0 && <span className="tab-count">{requests.length}</span>}
          </button>
          <button type="button" role="tab" aria-selected={tab === "upcoming"} className={tab === "upcoming" ? "on" : ""} onClick={() => setTab("upcoming")}>
            Upcoming
          </button>
          <button type="button" role="tab" aria-selected={tab === "past"} className={tab === "past" ? "on" : ""} onClick={() => setTab("past")}>
            Past
          </button>
        </div>

        {error && <div className="form-message error">{error}</div>}
        {bookings === null && !error && <div className="empty-state">Loading bookings...</div>}
        {bookings && list.length === 0 && (
          <div className="empty-state">
            {tab === "requests" ? "No requests right now. New ones show up here and on your bell." : tab === "upcoming" ? "No confirmed visits coming up." : "Nothing here yet."}
          </div>
        )}

        {list.map((b) => (
          <BookingCard key={b.id} booking={b} side="host">
            {b.status === "requested" && (
              <div className="btn-grid">
                <button type="button" className="btn-light" disabled={busy === b.id} onClick={() => answer(b, "decline")}>
                  Decline
                </button>
                <button type="button" className="btn-dark" disabled={busy === b.id} onClick={() => answer(b, "accept")}>
                  Accept
                </button>
              </div>
            )}
          </BookingCard>
        ))}
      </main>
      <BottomNav role="host" />
    </div>
  );
}