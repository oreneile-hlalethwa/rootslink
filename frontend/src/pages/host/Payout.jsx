import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Landmark, ShieldCheck } from "lucide-react";
import PageHeader from "../../components/PageHeader.jsx";
import { api } from "../../lib/api.js";
import { useToast } from "../../context/ToastContext.jsx";
import { BANKS } from "../../lib/options.js";

// Where withdrawals go. After saving, the app only ever shows the last 4 digits.
export default function Payout() {
  const navigate = useNavigate();
  const toast = useToast();
  const [saved, setSaved] = useState(undefined); // undefined = loading, null = none yet
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ bank: "", holder: "", account_type: "cheque", account_number: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/me/payout")
      .then((p) => {
        setSaved(p);
        if (p) setForm({ bank: p.bank, holder: p.holder, account_type: p.account_type, account_number: "" });
        else setEditing(true);
      })
      .catch((err) => {
        setError(err.message);
        setSaved(null);
      });
  }, []);

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const branch = BANKS.find(([name]) => name === form.bank)?.[1];

  async function save(e) {
    e.preventDefault();
    setError("");
    const digits = form.account_number.replace(/[\s-]/g, "");
    if (!form.bank) return setError("Choose your bank");
    if (form.holder.trim().length < 2) return setError("Enter the account holder's name");
    if (!/^[0-9]{6,16}$/.test(digits)) return setError("Account number must be 6 to 16 digits");

    setSaving(true);
    try {
      const p = await api("/me/payout", { method: "PUT", body: { ...form, account_number: digits } });
      setSaved(p);
      setEditing(false);
      setForm({ ...form, account_number: "" });
      toast({ title: "Payout details saved", detail: `${p.bank} ••${p.last4}` });
    } catch (err) {
      setError(err.message);
    }
    setSaving(false);
  }

  return (
    <div className="screen">
      <PageHeader title="Payout details" onBack={() => navigate(-1)} />
      <main className="screen-body host-body" style={{ gap: 16 }}>
        {saved === undefined && <div className="empty-state">Loading...</div>}

        {saved && !editing && (
          <>
            <section className="card payout-card">
              <span className="payout-icon">
                <Landmark size={22} />
              </span>
              <span style={{ flex: 1 }}>
                <b>
                  {saved.bank} ••{saved.last4}
                </b>
                <span>
                  {saved.holder} · {saved.account_type === "cheque" ? "Cheque" : "Savings"} · Branch {saved.branch_code}
                </span>
              </span>
            </section>
            <div className="earn-note" style={{ background: "var(--green-soft)", color: "var(--green)" }}>
              <ShieldCheck size={18} style={{ flexShrink: 0 }} />
              <span>Withdrawals from your wallet go to this account. Only the last 4 digits are shown in the app.</span>
            </div>
            <button type="button" className="btn-outline" onClick={() => setEditing(true)}>
              Change account
            </button>
          </>
        )}

        {saved !== undefined && editing && (
          <form onSubmit={save} noValidate style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <p className="booking-detail" style={{ margin: 0 }}>
              Add the bank account your withdrawals should go to. It must be in your name or your business's name.
            </p>
            <div className="field">
              <label htmlFor="b-bank">Bank</label>
              <select id="b-bank" value={form.bank} onChange={update("bank")}>
                <option value="">Select your bank</option>
                {BANKS.map(([name]) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
              {branch && <span className="booking-detail">Branch code {branch} (filled in for you)</span>}
            </div>
            <div className="field">
              <label htmlFor="b-holder">Account holder</label>
              <input id="b-holder" value={form.holder} onChange={update("holder")} maxLength={120} autoComplete="name" />
            </div>
            <div className="field">
              <label htmlFor="b-type">Account type</label>
              <select id="b-type" value={form.account_type} onChange={update("account_type")}>
                <option value="cheque">Cheque / current</option>
                <option value="savings">Savings</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="b-number">Account number</label>
              <input
                id="b-number"
                inputMode="numeric"
                autoComplete="off"
                value={form.account_number}
                onChange={update("account_number")}
                maxLength={20}
                placeholder={saved ? `Re-enter to change (now ••${saved.last4})` : ""}
              />
            </div>

            {error && (
              <div className="form-message error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="btn-primary" disabled={saving} aria-busy={saving}>
              {saving && <span className="spinner" aria-hidden="true" />}
              {saving ? "Saving..." : "Save payout details"}
            </button>
            {saved && (
              <button type="button" className="btn-outline" disabled={saving} onClick={() => setEditing(false)}>
                Cancel
              </button>
            )}
          </form>
        )}
      </main>
    </div>
  );
}