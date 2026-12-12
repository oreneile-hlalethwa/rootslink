import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { QrCode, TrendingUp, MapPin, ImagePlus, ChevronRight } from "lucide-react";
import TopBar from "../../components/TopBar.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import BottomNav from "../../components/BottomNav.jsx";

// Sample data until the FastAPI backend is connected
const HOST = { today: 1250, week: 4800, bookings: 12, rating: 4.9, trend: 18 };

const BOOKINGS = [
  { id: "b1", initials: "EC", color: "#7A4B2A", name: "Emma Clarke", detail: "Cooking class · 10:00 · 2 guests", confirmed: true },
  { id: "b2", initials: "TM", color: "#5B6B3A", name: "Thabo Mokoena", detail: "Beadwork workshop · 13:00 · 1 guest", confirmed: false },
  { id: "b3", initials: "JL", color: "#8C5A2B", name: "Jan Lewis", detail: "Cooking class · 15:30 · 4 guests", confirmed: false },
];

const rand = (n) => "R" + n.toLocaleString("en-ZA");

export default function HostHome() {
  const { firstName } = useAuth();
  const navigate = useNavigate();
  const [bookings, setBookings] = useState(BOOKINGS);

  function confirm(id) {
    setBookings((list) => list.map((b) => (b.id === id ? { ...b, confirmed: true } : b)));
  }

  return (
    <div className="screen">
      <TopBar role="host" />

      <main className="screen-body host-body">
        <div className="greeting">Sawubona{firstName ? `, ${firstName}` : ""}</div>

        <button type="button" className="banner ochre" onClick={() => navigate("/host/posts/new")}>
          <span className="banner-icon" style={{ background: "#FFFFFF", color: "var(--terracotta)" }}>
            <ImagePlus size={20} />
          </span>
          <span style={{ flex: 1, textAlign: "left" }}>
            <b>Share a moment</b>
            <br />
            Post a photo or video for visitors to see
          </span>
          <ChevronRight size={18} />
        </button>

        <section className="card" aria-label="Earnings">
          <div className="earn-top">
            <div>
              <div className="earn-label">Earned today</div>
              <div className="earn-amount">{rand(HOST.today)}</div>
              <span className="trend">
                <TrendingUp size={14} strokeWidth={2.4} />
                {HOST.trend}% vs yesterday
              </span>
            </div>
            <button type="button" className="qr-btn">
              <QrCode size={18} />
              My QR
            </button>
          </div>

          <div className="earn-stats">
            <div>
              <span className="stat-label">This week</span>
              <span className="stat-value">{rand(HOST.week)}</span>
            </div>
            <div>
              <span className="stat-label">Bookings</span>
              <span className="stat-value">{HOST.bookings}</span>
            </div>
            <div>
              <span className="stat-label">Rating</span>
              <span className="stat-value">{HOST.rating}</span>
            </div>
          </div>
        </section>

        <section aria-label="Today's bookings" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="section-head">
            <h2>Today's bookings</h2>
            <a href="#" className="link" style={{ fontSize: 13 }}>
              See all
            </a>
          </div>

          {bookings.map((b) => (
            <div key={b.id} className="booking">
              <div className="avatar" style={{ background: b.color, width: 40, height: 40 }}>
                {b.initials}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="booking-name">{b.name}</div>
                <div className="booking-detail">{b.detail}</div>
              </div>
              {b.confirmed ? (
                <span className="confirmed">Confirmed</span>
              ) : (
                <button type="button" className="confirm-btn" onClick={() => confirm(b.id)}>
                  Confirm
                </button>
              )}
            </div>
          ))}
        </section>

        <section className="tip" aria-label="Visitor hotspots">
          <div className="tip-icon">
            <MapPin size={22} />
          </div>
          <div>
            <b>Busy near you:</b> most visitors pass the craft market between 10:00 and 13:00 on Saturdays.
          </div>
        </section>
      </main>

      <BottomNav role="host" />
    </div>
  );
}