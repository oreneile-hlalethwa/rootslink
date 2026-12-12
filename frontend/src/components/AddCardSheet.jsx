import { useState } from "react";
import { Lock } from "lucide-react";
import BottomSheet from "./BottomSheet.jsx";
import CardVisual from "./CardVisual.jsx";
import { api } from "../lib/api.js";
import { useToast } from "../context/ToastContext.jsx";

// Formats as the user types: "4242424242424242" -> "4242 4242 4242 4242"
const formatNumber = (v) => v.replace(/\D/g, "").slice(0, 19).replace(/(.{4})/g, "$1 ").trim();
const formatExpiry = (v) => {
  const d = v.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

export default function AddCardSheet({ onClose, onAdded }) {
  const toast = useToast();
  const [number, setNumber] = useState("");
  const [holder, setHolder] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [cvvFocus, setCvvFocus] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(e) {
    e.preventDefault();
    setError("");
    const [mm, yy] = expiry.split("/");
    if (!mm || !yy || yy.length !== 2) {
      setError("Enter the expiry date as MM/YY");
      return;
    }
    setSaving(true);
    try {
      const card = await api("/wallet/cards", {
        method: "POST",
        body: { holder, number, exp_month: Number(mm), exp_year: 2000 + Number(yy), cvv },
      });
      toast({ title: "Card added", detail: `${card.brand} •••• ${card.last4} is ready to use` });
      onAdded(card);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <BottomSheet title="Add a card" onClose={onClose}>
      <CardVisual number={number} holder={holder.toUpperCase()} expiry={expiry} cvv={cvv} flipped={cvvFocus} />

      <form className="form" onSubmit={save} style={{ marginTop: 4 }}>
        <div className="field">
          <label htmlFor="c-number">Card number</label>
          <input id="c-number" inputMode="numeric" autoComplete="cc-number" placeholder="Card number" value={number} onChange={(e) => setNumber(formatNumber(e.target.value))} required />
        </div>
        <div className="field">
          <label htmlFor="c-holder">Name on card</label>
          <input id="c-holder" autoComplete="cc-name" placeholder="Name on card" value={holder} onChange={(e) => setHolder(e.target.value)} required />
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="c-exp">Expiry</label>
            <input id="c-exp" inputMode="numeric" autoComplete="cc-exp" placeholder="MM/YY" value={expiry} onChange={(e) => setExpiry(formatExpiry(e.target.value))} required />
          </div>
          <div className="field">
            <label htmlFor="c-cvv">CVV</label>
            <input
              id="c-cvv"
              inputMode="numeric"
              autoComplete="cc-csc"
              placeholder="CVV"
              value={cvv}
              onChange={(e) => setCvv(e.target.value.replace(/\D/g, "").slice(0, 4))}
              onFocus={() => setCvvFocus(true)}
              onBlur={() => setCvvFocus(false)}
              required
            />
          </div>
        </div>

        {error && (
          <div className="form-message error" role="alert">
            {error}
          </div>
        )}

        <button type="submit" className="btn-primary" disabled={saving} aria-busy={saving}>
          {saving && <span className="spinner" aria-hidden="true" />}
          {saving ? "Adding card..." : "Add card"}
        </button>
        <div className="secure-note">
          <Lock size={14} />
          We only keep the last 4 digits. Your full card number and CVV are never stored.
        </div>
      </form>
    </BottomSheet>
  );
}