import { useState } from "react";
import { Settings, Download, Send, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import PageHeader from "../../components/PageHeader.jsx";
import BottomNav from "../../components/BottomNav.jsx";
import QrPlaceholder from "../../components/QrPlaceholder.jsx";

// Sample data until the wallet is connected to the backend.
// Amounts are after the 5% RootsLink fee (R500 booking = R475 to the host).
const START_BALANCE = 3420;
const PAYMENTS = [
  { id: 1, title: "Emma Clarke", detail: "Cooking class · Today 10:00", amount: 475 },
  { id: 2, title: "Thabo Mokoena", detail: "Beadwork workshop · Yesterday", amount: 238 },
];

export default function HostWallet() {
  const [withdrawn, setWithdrawn] = useState(false);

  const activity = withdrawn
    ? [{ id: 0, title: "Withdrawal", detail: "To your bank account · Just now", amount: -START_BALANCE }, ...PAYMENTS]
    : PAYMENTS;

  return (
    <div className="screen">
      <PageHeader title="Wallet">
        <button type="button" className="icon-btn" aria-label="Wallet settings">
          <Settings size={22} />
        </button>
      </PageHeader>

      <main className="screen-body host-body">
        <section className="card" aria-label="Balance" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 20px" }}>
          <div>
            <div className="earn-label">Available balance</div>
            <div className="earn-amount" style={{ fontSize: 32 }}>
              R{withdrawn ? 0 : START_BALANCE.toLocaleString("en-ZA")}
            </div>
          </div>
          <button
            type="button"
            className="qr-btn"
            style={{ background: withdrawn ? "var(--green)" : "var(--text)" }}
            onClick={() => setWithdrawn(true)}
            disabled={withdrawn}
          >
            {withdrawn ? "Sent to bank" : "Withdraw"}
          </button>
        </section>

        <section className="card" aria-label="Your payment QR code" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, textAlign: "center" }}>
          <div style={{ fontSize: 15, fontWeight: 700 }}>Show this to visitors to get paid</div>
          <QrPlaceholder />
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="mini-btn" style={{ height: 40, borderRadius: 999, padding: "0 14px" }}>
              <Download size={16} />
              Save to print
            </button>
            <button type="button" className="mini-btn" style={{ height: 40, borderRadius: 999, padding: "0 14px" }}>
              <Send size={16} />
              Share
            </button>
          </div>
        </section>

        <section aria-label="Recent activity" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div className="section-head">
            <h2>Recent activity</h2>
            <a href="#" className="link" style={{ fontSize: 13 }}>
              See all
            </a>
          </div>
          {activity.map((p) => {
            const incoming = p.amount > 0;
            return (
              <div key={p.id} className="tx">
                <div className={`tx-icon ${incoming ? "in" : ""}`}>
                  {incoming ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="booking-name">{p.title}</div>
                  <div className="booking-detail">{p.detail}</div>
                </div>
                <div className={`tx-amount ${incoming ? "in" : ""}`}>
                  {incoming ? "+" : "-"}R{Math.abs(p.amount).toLocaleString("en-ZA")}
                </div>
              </div>
            );
          })}
        </section>
      </main>

      <BottomNav role="host" />
    </div>
  );
}