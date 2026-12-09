import { Link } from "react-router-dom";
import { Plus, ScanQrCode, Crown, CreditCard, ChevronRight, ArrowUpRight, ArrowDownLeft } from "lucide-react";
import PageHeader from "../../components/PageHeader.jsx";
import BottomNav from "../../components/BottomNav.jsx";

// Sample data until the wallet is connected to the backend
const BALANCE = 600;
const PAYMENTS = [
  { id: 1, title: "Nomsa Dlamini", detail: "Cooking class · Today", amount: -250 },
  { id: 2, title: "Wallet top up", detail: "From your card · Yesterday", amount: 500 },
  { id: 3, title: "Thandi Zulu", detail: "Beadwork workshop · Monday", amount: -180 },
];

export default function VisitorWallet() {
  return (
    <div className="screen">
      <PageHeader title="Wallet" />

      <main className="screen-body host-body">
        <section className="card" aria-label="Balance" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <div className="earn-label">Wallet balance</div>
            <div className="earn-amount">R{BALANCE}</div>
          </div>
          <div className="btn-grid">
            <button type="button" className="btn-dark">
              <Plus size={18} />
              Top up
            </button>
            <Link to="/visitor/scan" className="btn-light">
              <ScanQrCode size={18} />
              Scan to pay
            </Link>
          </div>
        </section>

        <button type="button" className="banner dark">
          <span className="banner-icon" style={{ background: "#E0A526", color: "#1F1F1F" }}>
            <Crown size={20} />
          </span>
          <span style={{ flex: 1 }}>
            <b>Go Premium for R49 a month</b>
            <br />
            Full VR tours and no booking fees
          </span>
          <ChevronRight size={18} />
        </button>

        <button type="button" className="menu-card menu-row" style={{ borderTop: "1px solid var(--border)" }}>
          <span className="banner-icon" style={{ background: "#F4F1EC" }}>
            <CreditCard size={20} />
          </span>
          <span style={{ flex: 1, fontWeight: 600 }}>Add a card for top ups</span>
          <ChevronRight size={18} color="#9A9A9A" />
        </button>

        <section aria-label="Recent payments" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div className="section-head">
            <h2>Recent payments</h2>
            <a href="#" className="link" style={{ fontSize: 13 }}>
              See all
            </a>
          </div>
          {PAYMENTS.map((p) => {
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
                  {incoming ? "+" : "-"}R{Math.abs(p.amount)}
                </div>
              </div>
            );
          })}
        </section>
      </main>

      <BottomNav role="visitor" />
    </div>
  );
}