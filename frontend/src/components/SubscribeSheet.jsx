import { useState } from "react";
import { Crown, Wallet, CreditCard, Check } from "lucide-react";
import BottomSheet from "./BottomSheet.jsx";
import { api } from "../lib/api.js";
import { useToast } from "../context/ToastContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { money, shortDate } from "../utils/format.js";

const PRICE_CENTS = 4900;
const PERKS = ["Full VR tours of every experience", "No booking fees", "Trip planner to combine experiences"];

// Pay for Premium from the wallet (needs enough balance) or a card (always approves in the prototype)
export default function SubscribeSheet({ balanceCents, cards, premiumUntil, onClose, onDone, onAddCard }) {
  const toast = useToast();
  const { refreshProfile } = useAuth();
  const [method, setMethod] = useState("wallet");
  const [cardId, setCardId] = useState(cards[0]?.id || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const active = premiumUntil && new Date(premiumUntil) > new Date();

  async function subscribe() {
    setError("");
    if (method === "wallet" && balanceCents < PRICE_CENTS) {
      setError("Insufficient funds. Top up your wallet or pay with a card.");
      return;
    }
    setSaving(true);
    try {
      const tx = await api("/subscribe", {
        method: "POST",
        body: method === "card" ? { method, card_id: cardId } : { method },
      });
      toast({ amount: money(tx.amount_cents), title: "RootsLink Premium", detail: tx.detail });
      await refreshProfile();
      onDone();
    } catch (err) {
      setError(err.message === "Insufficient funds" ? "Insufficient funds. Top up your wallet or pay with a card." : err.message);
      setSaving(false);
    }
  }

  return (
    <BottomSheet title="RootsLink Premium" onClose={onClose}>
      <div className="premium-hero">
        <Crown size={28} />
        <div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>
            R49 <span style={{ fontSize: 14, fontWeight: 500 }}>a month</span>
          </div>
          {active && <div style={{ fontSize: 13 }}>Active until {shortDate(premiumUntil)}. Paying adds 30 days.</div>}
        </div>
      </div>
      <ul className="perk-list">
        {PERKS.map((p) => (
          <li key={p}>
            <Check size={16} />
            {p}
          </li>
        ))}
      </ul>

      <div className="option-list" role="radiogroup" aria-label="Pay with">
        <label className={`option ${method === "wallet" ? "active" : ""}`}>
          <input type="radio" name="method" checked={method === "wallet"} onChange={() => setMethod("wallet")} />
          <Wallet size={20} />
          <span style={{ flex: 1 }}>Wallet balance</span>
          <span className="menu-detail">{money(balanceCents)}</span>
        </label>
        <label className={`option ${method === "card" ? "active" : ""}`}>
          <input type="radio" name="method" checked={method === "card"} onChange={() => setMethod("card")} />
          <CreditCard size={20} />
          <span style={{ flex: 1 }}>Card</span>
        </label>
      </div>

      {method === "card" &&
        (cards.length === 0 ? (
          <button type="button" className="btn-light" onClick={onAddCard}>
            Add a card
          </button>
        ) : (
          <select className="select-plain" value={cardId} onChange={(e) => setCardId(e.target.value)} aria-label="Choose a card">
            {cards.map((c) => (
              <option key={c.id} value={c.id}>
                {c.brand} •••• {c.last4}
              </option>
            ))}
          </select>
        ))}

      {error && (
        <div className="form-message error" role="alert">
          {error}
        </div>
      )}

      <button type="button" className="btn-primary" disabled={saving || (method === "card" && !cardId)} aria-busy={saving} onClick={subscribe}>
        {saving && <span className="spinner" aria-hidden="true" />}
        {saving ? "Processing..." : `Pay ${money(PRICE_CENTS)}`}
      </button>
    </BottomSheet>
  );
}