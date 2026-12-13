import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { TrendingUp, TrendingDown, Eye, CalendarCheck, Star, Clock, Lightbulb } from "lucide-react";
import PageHeader from "../../components/PageHeader.jsx";
import BottomNav from "../../components/BottomNav.jsx";
import { api } from "../../lib/api.js";
import { money } from "../../utils/format.js";

const PERIODS = [
  ["week", "This week", "last week"],
  ["month", "Month", "the 4 weeks before"],
  ["year", "Year", "the year before"],
];

function change(now, before) {
  if (!before) return now ? { up: true, text: "New this period" } : null;
  const pct = Math.round(((now - before) / before) * 100);
  return { up: pct >= 0, text: `${Math.abs(pct)}% ${pct >= 0 ? "up" : "down"}` };
}

// Real numbers from bookings, payments, views and reviews
export default function HostInsights() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState("week");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setData(null);
    setError("");
    api(`/host/insights?period=${period}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [period]);

  const compare = PERIODS.find(([id]) => id === period)[2];
  const max = data ? Math.max(1, ...data.bars.map((b) => b.cents)) : 1;
  const trend = data && change(data.earnings_cents, data.previous_cents);
  const viewTrend = data && change(data.views, data.previous_views);
  const b = data?.bookings;
  const conversion = data && data.views ? Math.round(((b.confirmed + b.waiting) / data.views) * 100) : null;
  const topMax = data ? Math.max(1, ...data.top.map((t) => t.bookings || t.views)) : 1;

  // One useful tip, from what the numbers say
  let tip = null;
  if (data) {
    if (data.live_listings === 0) tip = { text: "You have no live experiences, so visitors can't find you. Publish one from My listings.", to: "/host/listings" };
    else if (b.waiting > 0) tip = { text: `${b.waiting} booking request${b.waiting > 1 ? "s are" : " is"} waiting. Hosts who answer quickly get more bookings.`, to: "/host/bookings" };
    else if (data.views >= 10 && conversion !== null && conversion < 5)
      tip = { text: "Lots of people look but few book. Try better photos, a clearer title, or a 4D Story in your own voice.", to: "/host/listings" };
    else if (data.views < 5) tip = { text: "Few views so far. Share a post with your place name as a hashtag to bring visitors in.", to: "/host/posts/new" };
    else if (!data.rating_count) tip = { text: "No reviews yet. Kindly remind visitors after their visit to rate it in My trips." };
  }

  return (
    <div className="screen">
      <PageHeader title="Insights" />

      <main className="screen-body host-body" style={{ gap: 14 }}>
        <div className="tabs" role="tablist" aria-label="Time period" style={{ marginTop: 0, gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
          {PERIODS.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={period === id} className={`tab ${period === id ? "active" : ""}`} onClick={() => setPeriod(id)}>
              {label}
            </button>
          ))}
        </div>

        {error && <div className="form-message error">{error}</div>}
        {!data && !error && <div className="empty-state">Loading your numbers...</div>}

        {data && (
          <>
            <section className="card" aria-label="Earnings" style={{ display: "flex", flexDirection: "column", gap: 14, padding: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 8 }}>
                <div>
                  <div className="earn-label">Earnings after fees</div>
                  <div className="earn-amount" style={{ fontSize: 28, margin: "4px 0 0" }}>
                    {money(data.earnings_cents)}
                  </div>
                </div>
                {trend && (
                  <span className={`trend ${trend.up ? "" : "down"}`} title={`Compared with ${compare}`}>
                    {trend.up ? <TrendingUp size={14} strokeWidth={2.4} /> : <TrendingDown size={14} strokeWidth={2.4} />}
                    {trend.text}
                  </span>
                )}
              </div>
              <div className="bar-chart" role="img" aria-label="Earnings per period">
                {data.bars.map((bar, i) => (
                  <div key={`${bar.label}${i}`} className="bar-col" title={money(bar.cents)}>
                    <div className={`bar ${bar.cents === max && bar.cents > 0 ? "top" : ""}`} style={{ height: Math.max(4, (bar.cents / max) * 110) }} />
                    {bar.label}
                  </div>
                ))}
              </div>
            </section>

            <section className="insight-grid" aria-label="Key numbers">
              <div className="insight-tile">
                <Eye size={18} />
                <b>{data.views}</b>
                <span>Views</span>
                {viewTrend && <em className={viewTrend.up ? "" : "down"}>{viewTrend.text}</em>}
              </div>
              <div className="insight-tile">
                <CalendarCheck size={18} />
                <b>{b.confirmed + b.waiting}</b>
                <span>Bookings</span>
                <em>
                  {b.confirmed} confirmed{b.waiting ? `, ${b.waiting} waiting` : ""}
                </em>
              </div>
              <div className="insight-tile">
                <TrendingUp size={18} />
                <b>{conversion === null ? "-" : `${conversion}%`}</b>
                <span>Views that booked</span>
              </div>
              <button type="button" className="insight-tile" onClick={() => navigate("/host/reviews")}>
                <Star size={18} />
                <b>{data.rating ? data.rating.toFixed(1) : "New"}</b>
                <span>Rating</span>
                <em>
                  {data.rating_count} review{data.rating_count === 1 ? "" : "s"}
                </em>
              </button>
            </section>

            {(b.declined > 0 || b.cancelled > 0) && (
              <div className="booking-detail" style={{ padding: "0 4px" }}>
                Also {b.declined} declined and {b.cancelled} cancelled this period.
              </div>
            )}

            <section className="card" aria-label="Top experiences" style={{ display: "flex", flexDirection: "column", gap: 12, padding: 16 }}>
              <h2 style={{ margin: 0, fontSize: 15 }}>Top experiences</h2>
              {data.top.length === 0 && <div className="booking-detail">Add an experience to see how it does.</div>}
              {data.top.map((t) => (
                <button key={t.id} type="button" className="top-row" onClick={() => navigate(`/experience/${t.id}`)}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 14 }}>
                    <span style={{ fontWeight: 600, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {t.title}
                      {t.status !== "live" && <span className="mention-role"> (draft)</span>}
                    </span>
                    <span style={{ color: "var(--text-muted)", flexShrink: 0 }}>
                      {t.bookings} booking{t.bookings === 1 ? "" : "s"} · {t.views} view{t.views === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="progress-line">
                    <div style={{ width: `${((t.bookings || t.views) / topMax) * 100}%` }} />
                  </div>
                </button>
              ))}
            </section>

            {data.busiest && (
              <section className="tip" aria-label="Busiest time">
                <div className="tip-icon">
                  <Clock size={22} />
                </div>
                <div>
                  <b>Busiest time:</b> {data.busiest.day} at {data.busiest.time}. Open more spots then.
                </div>
              </section>
            )}

            {tip && (
              <button type="button" className="tip" style={{ textAlign: "left", border: 0, width: "100%" }} onClick={() => tip.to && navigate(tip.to)} disabled={!tip.to}>
                <div className="tip-icon">
                  <Lightbulb size={22} />
                </div>
                <div>{tip.text}</div>
              </button>
            )}
          </>
        )}
      </main>

      <BottomNav role="host" />
    </div>
  );
}