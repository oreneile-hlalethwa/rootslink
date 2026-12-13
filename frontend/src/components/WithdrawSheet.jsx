import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Landmark, ChevronRight } from "lucide-react";
import BottomSheet from "./BottomSheet.jsx";
import { api } from "../lib/api.js";
import { useToast } from "../context/ToastContext.jsx";
import { money } from "../utils/format.js";

// Hosts move money to their bank. The notification shows only the amount, never the balance left.
export default function WithdrawSheet({ balanceCents, onClose, onDone }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [payout, setPayout] = useState(undefined); // undefined = loading, null = not added yet
  const [amount, setAmount] = useState(String(Math.floor(balanceCents / 100)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/me/payout")
      .then(setPayout)
      .catch(() => setPayout(null));
  }, []);

  async function withdraw() {
    setError("");
    const rands = Number(amount);
    if (!rands || rands < 10) {
      setError("The minimum withdrawal is R10");
      return;
    }
    setSaving(true);
    try {
      const tx = await api("/wallet/withdraw", { method: "POST", body: { amount_cents: Math.round(rands * 100) } });
      toast({ amount: money(-tx.amount_cents, { sign: true }), title: `Withdrawal to ${payout.bank} ••${payout.last4}`, detail: "Usually clears within 1 working day" });
      onDone();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <BottomSheet title="Withdraw to bank" onClose={onClose}>
      {payout === null ? (
        <>
          <p className="booking-detail" style={{ margin: 0 }}>
            Add the bank account your money should go to before you withdraw.
          </p>
          <button type="button" className="btn-primary" onClick={() => navigate("/host/payout")}>
            <Landmark size={18} />
            Add payout details
          </button>
        </>
      ) : (
      <>
      <button type="button" className="option active" onClick={() => navigate("/host/payout")}>
        <Landmark size={20} />
        <span style={{ flex: 1, textAlign: "left" }}>{payout ? `${payout.bank} ••${payout.last4}` : "Loading..."}</span>
        <span className="menu-detail">{money(balanceCents)} available</span>
        <ChevronRight size={16} />
      </button>
      <div className="field">
        <label htmlFor="w-amount">Amount (R)</label>
        <input id="w-amount" type="number" inputMode="decimal" min={10} value={amount} onChange={(e) => setAmount(e.target.value)} className="amount-input" />
      </div>
      <div className="chip-scroll">
        {[25, 50, 100].map((pct) => (
          <button key={pct} type="button" className="filter-chip" onClick={() => setAmount(String(Math.floor((balanceCents * pct) / 10000)))}>
            {pct === 100 ? "All" : `${pct}%`}
          </button>
        ))}
      </div>

      {error && (
        <div className="form-message error" role="alert">
          {error}
        </div>
      )}

      <button type="button" className="btn-primary" disabled={saving || !payout || balanceCents < 1000} aria-busy={saving} onClick={withdraw}>
        {saving && <span className="spinner" aria-hidden="true" />}
        {saving ? "Sending..." : `Withdraw R${Number(amount) || 0}`}
      </button>
      </>
      )}
    </BottomSheet>
  );
}