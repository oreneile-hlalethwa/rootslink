import { useState } from "react";
import { TrendingUp, MapPin } from "lucide-react";
import PageHeader from "../../components/PageHeader.jsx";
import BottomNav from "../../components/BottomNav.jsx";

// Sample data until insights are connected to the backend
const PERIODS = {
  week: {
    label: "This week",
    total: "R4 800",
    trend: "12% vs last week",
    bars: [["Mon", 30], ["Tue", 45], ["Wed", 25], ["Thu", 60], ["Fri", 50], ["Sat", 100], ["Sun", 80]],
  },
  month: {
    label: "Month",
    total: "R18 200",
    trend: "8% vs last month",
    bars: [["W1", 55], ["W2", 70], ["W3", 100], ["W4", 85]],
  },
  year: {
    label: "Year",
    total: "R96 500",
    trend: "New this year",
    bars: [["Jan", 20], ["Mar", 35], ["May", 40], ["Jul", 60], ["Sep", 75], ["Nov", 100]],
  },
};

const TOP = [
  { title: "Umngqusho cooking class", bookings: 8, pct: 80 },
  { title: "Beadwork workshop", bookings: 4, pct: 40 },
];

export default function HostInsights() {
  const [period, setPeriod] = useState("week");
  const data = PERIODS[period];
  const max = Math.max(...data.bars.map(([, v]) => v));

  return (
    <div className="screen">
      <PageHeader title="Insights" />

      <main className="screen-body host-body" style={{ gap: 14 }}>
        <div className="tabs" role="tablist" aria-label="Time period" style={{ marginTop: 0, gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
          {Object.entries(PERIODS).map(([id, p]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={period === id}
              className={`tab ${period === id ? "active" : ""}`}
              onClick={() => setPeriod(id)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <section className="card" aria-label="Earnings" style={{ display: "flex", flexDirection: "column", gap: 14, padding: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <div>
              <div className="earn-label">Earnings</div>
              <div className="earn-amount" style={{ fontSize: 28, margin: "4px 0 0" }}>{data.total}</div>
            </div>
            <span className="trend">
              <TrendingUp size={14} strokeWidth={2.4} />
              {data.trend}
            </span>
          </div>
          <div className="bar-chart">
            {data.bars.map(([label, value]) => (
              <div key={label} className="bar-col">
                <div className={`bar ${value === max ? "top" : ""}`} style={{ height: value * 1.1 }} />
                {label}
              </div>
            ))}
          </div>
        </section>

        <section className="card" aria-label="Top experiences" style={{ display: "flex", flexDirection: "column", gap: 12, padding: 16 }}>
          <h2 style={{ margin: 0, fontSize: 15 }}>Top experiences</h2>
          {TOP.map((t) => (
            <div key={t.title} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
                <span style={{ fontWeight: 600 }}>{t.title}</span>
                <span style={{ color: "var(--text-muted)" }}>{t.bookings} bookings</span>
              </div>
              <div className="progress-line">
                <div style={{ width: `${t.pct}%` }} />
              </div>
            </div>
          ))}
        </section>

        <section className="tip" aria-label="Visitor hotspots">
          <div className="tip-icon">
            <MapPin size={22} />
          </div>
          <div>
            <b>Busiest time:</b> Saturdays 10:00 to 13:00 near the craft market. Open more slots then.
          </div>
        </section>
      </main>

      <BottomNav role="host" />
    </div>
  );
}