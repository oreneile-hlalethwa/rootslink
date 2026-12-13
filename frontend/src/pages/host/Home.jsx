import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { QrCode, TrendingUp, TrendingDown, Lightbulb, ImagePlus, ChevronRight, ArrowDownLeft, CalendarCheck } from "lucide-react";
import TopBar from "../../components/TopBar.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import BottomNav from "../../components/BottomNav.jsx";
import RootsieBubble from "../../components/RootsieBubble.jsx";
import { api } from "../../lib/api.js";
import { money, timeAgo } from "../../utils/format.js";

// A tip that fits where the host is right now
function tipFor(summary) {
  if (!summary) return null;
  if (summary.posts === 0) return "Hosts who post photos get noticed. Share a picture of your food, crafts or home today.";
  if (summary.week_count === 0) return "Print your QR from the Wallet and put it where visitors can see it, so they can pay you in one scan.";
  return "Saving a little from every payment adds up. Set a savings goal in your Money hub.";
}

export default function HostHome() {
  const { firstName } = useAuth();
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/host/summary")
      .then(setSummary)
      .catch((err) => setError(err.message));
  }, []);

  // Percentage change from yesterday, only when there's something to compare
  const trend =
    summary && summary.yesterday_cents > 0
      ? Math.round(((summary.today_cents - summary.yesterday_cents) / summary.yesterday_cents) * 100)
      : null;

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

        {summary?.booking_requests > 0 && (
          <button type="button" className="banner dark" onClick={() => navigate("/host/bookings")}>
            <span className="banner-icon" style={{ background: "#E0A526", color: "#1F1F1F" }}>
              <CalendarCheck size={20} />
            </span>
            <span style={{ flex: 1, textAlign: "left" }}>
              <b>
                {summary.booking_requests} booking {summary.booking_requests === 1 ? "request" : "requests"}
              </b>
              <br />
              Accept or decline within 24 hours
            </span>
            <ChevronRight size={18} />
          </button>
        )}

        {error && <div className="form-message error">{error}</div>}

        <section className="card" aria-label="Earnings">
          <div className="earn-top">
            <div>
              <div className="earn-label">Earned today</div>
              <div className="earn-amount">{summary ? money(summary.today_cents) : "..."}</div>
              {trend !== null && (
                <span className="trend" style={trend < 0 ? { background: "#FBE5E2", color: "#C0392B" } : undefined}>
                  {trend < 0 ? <TrendingDown size={14} strokeWidth={2.4} /> : <TrendingUp size={14} strokeWidth={2.4} />}
                  {Math.abs(trend)}% vs yesterday
                </span>
              )}
            </div>
            <button type="button" className="qr-btn" onClick={() => navigate("/host/wallet")}>
              <QrCode size={18} />
              My QR
            </button>
          </div>

          <div className="earn-stats">
            <div>
              <span className="stat-label">This week</span>
              <span className="stat-value">{summary ? money(summary.week_cents) : "..."}</span>
            </div>
            <div>
              <span className="stat-label">Payments</span>
              <span className="stat-value">{summary ? summary.week_count : "..."}</span>
            </div>
            <div>
              <span className="stat-label">Likes</span>
              <span className="stat-value">{summary ? summary.likes : "..."}</span>
            </div>
          </div>
        </section>

        <section aria-label="Recent payments" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="section-head">
            <h2>Recent payments</h2>
            <button type="button" className="link" style={{ border: 0, background: "none", fontSize: 13 }} onClick={() => navigate("/host/wallet")}>
              See all
            </button>
          </div>

          {summary?.recent.length === 0 && (
            <div className="empty-state" style={{ padding: "16px 0" }}>
              No payments yet. When visitors scan your QR, they show up here.
            </div>
          )}
          {summary?.recent.map((t) => (
            <div key={t.id} className="booking">
              <div className="tx-icon in">
                <ArrowDownLeft size={18} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="booking-name">{t.title}</div>
                <div className="booking-detail">
                  {t.detail.split(" · ")[0]} · {timeAgo(t.created_at)}
                </div>
              </div>
              <span className="tx-amount in">{money(t.amount_cents, { sign: true })}</span>
            </div>
          ))}
        </section>

        {summary && (
          <section className="tip" aria-label="Tip">
            <div className="tip-icon">
              <Lightbulb size={22} />
            </div>
            <div>{tipFor(summary)}</div>
          </section>
        )}
      </main>

      <RootsieBubble label="Hosting tips" />
      <BottomNav role="host" />
    </div>
  );
}