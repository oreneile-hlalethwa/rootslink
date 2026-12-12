import { useState } from "react";
import { Landmark } from "lucide-react";
import BottomSheet from "./BottomSheet.jsx";
import { api } from "../lib/api.js";
import { useToast } from "../context/ToastContext.jsx";
import { money } from "../utils/format.js";

// Hosts move money to their bank. The notification shows only the amount, never the balance left.
export default function WithdrawSheet({ balanceCents, onClose, onDone }) {
  const toast = useToast();
  const [amount, setAmount] = useState(String(Math.floor(balanceCents / 100)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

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
      toast({ amount: money(-tx.amount_cents, { sign: true }), title: "Withdrawal to your bank", detail: "Usually clears within 1 working day" });
      onDone();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <BottomSheet title="Withdraw to bank" onClose={onClose}>
      <div className="option active" style={{ cursor: "default" }}>
        <Landmark size={20} />
        <span style={{ flex: 1 }}>Your bank account</span>
        <span className="menu-detail">{money(balanceCents)} available</span>
      </div>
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

      <button type="button" className="btn-primary" disabled={saving || balanceCents < 1000} aria-busy={saving} onClick={withdraw}>
        {saving && <span className="spinner" aria-hidden="true" />}
        {saving ? "Sending..." : `Withdraw R${Number(amount) || 0}`}
      </button>
    </BottomSheet>
  );
}