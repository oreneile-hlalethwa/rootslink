import { Children } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarDays, Users, MessageSquareText } from "lucide-react";
import Avatar from "./Avatar.jsx";
import { money } from "../utils/format.js";

const STATUS = {
  requested: { label: "Waiting for host", className: "wait" },
  confirmed: { label: "Confirmed", className: "ok" },
  declined: { label: "Declined · refunded", className: "no" },
  cancelled: { label: "Cancelled · refunded", className: "no" },
};

const when = (b) =>
  `${new Date(`${b.date}T00:00:00`).toLocaleDateString("en-ZA", { weekday: "short", day: "numeric", month: "short" })} · ${b.time}`;

// One booking. "side" is who is looking: the visitor sees the host, the host sees the visitor.
export default function BookingCard({ booking: b, side, children }) {
  const navigate = useNavigate();
  const person = side === "host" ? b.visitor : b.host;
  const status = STATUS[b.status] || { label: b.status, className: "" };

  return (
    <article className="booking-card">
      <button type="button" className="booking-card-top" onClick={() => navigate(`/experience/${b.experience.id}`)}>
        <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
          <b className="booking-card-title">{b.experience.title}</b>
          <span className="booking-card-meta">
            <CalendarDays size={14} />
            {when(b)}
            <Users size={14} style={{ marginLeft: 6 }} />
            {b.guests}
          </span>
        </span>
        <span className={`status-pill ${status.className}`}>{status.label}</span>
      </button>

      <div className="booking-card-person">
        <Avatar name={person.full_name} url={person.avatar_url} size={34} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="mention-name" style={{ fontSize: 14 }}>
            {person.full_name}
          </span>
          <span className="mention-role">
            {side === "host" ? `Pays ${money(b.subtotal_cents)} · you get ${money(Math.round(b.subtotal_cents * 0.95))}` : `Paid ${money(b.total_cents)} · Ref ${b.reference}`}
          </span>
        </span>
        <button type="button" className="icon-btn" aria-label={`Message ${person.full_name}`} onClick={() => navigate(`/messages/${person.id}`)}>
          <MessageSquareText size={20} />
        </button>
      </div>

      {Children.toArray(children).length > 0 && <div className="booking-card-actions">{children}</div>}
    </article>
  );
}