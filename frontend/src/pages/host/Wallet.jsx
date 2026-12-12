import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Download, Send, ChevronRight, PiggyBank, QrCode } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import PageHeader from "../../components/PageHeader.jsx";
import BottomNav from "../../components/BottomNav.jsx";
import WithdrawSheet from "../../components/WithdrawSheet.jsx";
import RequestSheet from "../../components/RequestSheet.jsx";
import TransactionList from "../../components/TransactionList.jsx";
import { api } from "../../lib/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { money } from "../../utils/format.js";

export default function HostWallet() {
  const { fullName } = useAuth();
  const [wallet, setWallet] = useState(null);
  const [error, setError] = useState("");
  const [withdrawing, setWithdrawing] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const qrRef = useRef(null);

  const load = useCallback(() => {
    api("/wallet")
      .then(setWallet)
      .catch((err) => setError(err.message));
  }, []);

  useEffect(load, [load]);

  const qrValue = wallet?.pay_code ? `rootslink:pay:${wallet.pay_code}` : "";

  // Saves the QR as an image so the host can print it and stick it up at their stall or homestay
  function saveQr() {
    const canvas = qrRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `rootslink-pay-${wallet.pay_code}.png`;
    link.click();
  }

  async function shareCode() {
    const text = `Pay ${fullName || "me"} on RootsLink with host code ${wallet.pay_code}`;
    try {
      if (navigator.share) await navigator.share({ title: "RootsLink payment code", text });
      else await navigator.clipboard.writeText(text);
    } catch {
      // The person closed the share menu
    }
  }

  return (
    <div className="screen">
      <PageHeader title="Wallet" />

      <main className="screen-body host-body">
        {error && <div className="form-message error">{error}</div>}
        {!wallet && !error && <div className="empty-state">Loading your wallet...</div>}

        {wallet && (
          <>
            <section className="card" aria-label="Balance" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 20px" }}>
              <div>
                <div className="earn-label">Available balance</div>
                <div className="earn-amount" style={{ fontSize: 32 }}>
                  {money(wallet.balance_cents)}
                </div>
              </div>
              <button type="button" className="qr-btn" onClick={() => setWithdrawing(true)} disabled={wallet.balance_cents < 1000}>
                Withdraw
              </button>
            </section>

            <button type="button" className="btn-primary" onClick={() => setRequesting(true)}>
              <QrCode size={20} />
              Request an amount
            </button>

            <section className="card" aria-label="Your payment QR code" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, textAlign: "center" }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 700 }}>Your everyday QR</div>
                <div className="booking-detail">Visitors scan it and type the amount themselves</div>
              </div>
              <div className="qr-frame">
                <QRCodeCanvas ref={qrRef} value={qrValue} size={200} level="M" marginSize={2} fgColor="#1F1F1F" bgColor="#FFFFFF" />
              </div>
              <div className="pay-code">{wallet.pay_code}</div>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="mini-btn" style={{ height: 40, borderRadius: 999, padding: "0 14px" }} onClick={saveQr}>
                  <Download size={16} />
                  Save to print
                </button>
                <button type="button" className="mini-btn" style={{ height: 40, borderRadius: 999, padding: "0 14px" }} onClick={shareCode}>
                  <Send size={16} />
                  Share code
                </button>
              </div>
            </section>

            <Link to="/host/money" className="banner dark">
              <span className="banner-icon" style={{ background: "#E0A526", color: "#1F1F1F" }}>
                <PiggyBank size={20} />
              </span>
              <span style={{ flex: 1 }}>
                <b>Money hub</b>
                <br />
                Statements, savings goal and money tips
              </span>
              <ChevronRight size={18} />
            </Link>

            <section aria-label="Recent activity" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div className="section-head">
                <h2>Recent activity</h2>
              </div>
              <TransactionList transactions={wallet.transactions} empty="No payments yet. Visitors pay you by scanning your QR." />
            </section>
          </>
        )}
      </main>

      {requesting && <RequestSheet onClose={() => setRequesting(false)} onPaid={load} />}

      {withdrawing && (
        <WithdrawSheet
          balanceCents={wallet.balance_cents}
          onClose={() => setWithdrawing(false)}
          onDone={() => {
            setWithdrawing(false);
            load();
          }}
        />
      )}

      <BottomNav role="host" />
    </div>
  );
}