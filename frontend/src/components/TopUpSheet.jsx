import { useState } from "react";
import { CreditCard, Plus } from "lucide-react";
import BottomSheet from "./BottomSheet.jsx";
import { api } from "../lib/api.js";
import { useToast } from "../context/ToastContext.jsx";
import { money } from "../utils/format.js";

const QUICK = [100, 200, 500, 1000]; // Rand

// Choose an amount and a card, then load the wallet. The notification shows only the charge, not the balance.
export default function TopUpSheet({ cards, onClose, onDone, onAddCard }) {
  const toast = useToast();
  const [amount, setAmount] = useState("200");
  const [cardId, setCardId] = useState(cards[0]?.id || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function topUp() {
    setError("");
    const rands = Number(amount);
    if (!rands || rands < 10) {
      setError("The minimum top up is R10");
      return;
    }
    setSaving(true);
    try {
      const tx = await api("/wallet/topup", {
        method: "POST",
        body: { card_id: cardId, amount_cents: Math.round(rands * 100) },
      });
      toast({ amount: money(-tx.amount_cents), title: "Wallet top up", detail: `Charged to ${tx.detail.replace("From ", "")}` });
      onDone();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <BottomSheet title="Top up wallet" onClose={onClose}>
      <div className="field">
        <label htmlFor="t-amount">Amount (R)</label>
        <input id="t-amount" type="number" inputMode="decimal" min={10} value={amount} onChange={(e) => setAmount(e.target.value)} className="amount-input" />
      </div>
      <div className="chip-scroll">
        {QUICK.map((r) => (
          <button key={r} type="button" className={`filter-chip ${Number(amount) === r ? "active" : ""}`} onClick={() => setAmount(String(r))}>
            R{r}
          </button>
        ))}
      </div>

      <div className="field">
        <span style={{ fontSize: 13, fontWeight: 600 }}>Pay with</span>
        {cards.length === 0 ? (
          <button type="button" className="btn-light" onClick={onAddCard}>
            <Plus size={18} />
            Add a card first
          </button>
        ) : (
          <div className="option-list">
            {cards.map((c) => (
              <label key={c.id} className={`option ${cardId === c.id ? "active" : ""}`}>
                <input type="radio" name="card" checked={cardId === c.id} onChange={() => setCardId(c.id)} />
                <CreditCard size={20} />
                <span style={{ flex: 1 }}>
                  {c.brand} •••• {c.last4}
                </span>
              </label>
            ))}
            <button type="button" className="link" style={{ border: 0, background: "none", alignSelf: "flex-start", fontSize: 13 }} onClick={onAddCard}>
              + Add another card
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="form-message error" role="alert">
          {error}
        </div>
      )}

      <button type="button" className="btn-primary" disabled={saving || !cardId} aria-busy={saving} onClick={topUp}>
        {saving && <span className="spinner" aria-hidden="true" />}
        {saving ? "Topping up..." : `Top up R${Number(amount) || 0}`}
      </button>
    </BottomSheet>
  );
}