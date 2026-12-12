import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, ScanQrCode, Crown, CreditCard, ChevronRight, Trash2 } from "lucide-react";
import PageHeader from "../../components/PageHeader.jsx";
import BottomNav from "../../components/BottomNav.jsx";
import CardVisual from "../../components/CardVisual.jsx";
import AddCardSheet from "../../components/AddCardSheet.jsx";
import TopUpSheet from "../../components/TopUpSheet.jsx";
import SubscribeSheet from "../../components/SubscribeSheet.jsx";
import TransactionList from "../../components/TransactionList.jsx";
import { api } from "../../lib/api.js";
import { money, shortDate } from "../../utils/format.js";

export default function VisitorWallet() {
  const [wallet, setWallet] = useState(null);
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState(null); // null | "card" | "topup" | "premium"
  const [afterCard, setAfterCard] = useState(null); // reopen this sheet after adding a card

  const load = useCallback(() => {
    api("/wallet")
      .then(setWallet)
      .catch((err) => setError(err.message));
  }, []);

  useEffect(load, [load]);

  function done() {
    setSheet(null);
    load();
  }

  function addCardFrom(from) {
    setAfterCard(from);
    setSheet("card");
  }

  async function removeCard(id) {
    await api(`/wallet/cards/${id}`, { method: "DELETE" }).catch(() => {});
    load();
  }

  const premium = wallet?.premium_until && new Date(wallet.premium_until) > new Date();

  return (
    <div className="screen">
      <PageHeader title="Wallet" />

      <main className="screen-body host-body">
        {error && <div className="form-message error">{error}</div>}
        {!wallet && !error && <div className="empty-state">Loading your wallet...</div>}

        {wallet && (
          <>
            <section className="card" aria-label="Balance" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                <div className="earn-label">Wallet balance</div>
                <div className="earn-amount">{money(wallet.balance_cents)}</div>
              </div>
              <div className="btn-grid">
                <button type="button" className="btn-dark" onClick={() => (wallet.cards.length ? setSheet("topup") : addCardFrom("topup"))}>
                  <Plus size={18} />
                  Top up
                </button>
                <Link to="/visitor/scan" className="btn-light">
                  <ScanQrCode size={18} />
                  Scan to pay
                </Link>
              </div>
            </section>

            <button type="button" className="banner dark" onClick={() => setSheet("premium")}>
              <span className="banner-icon" style={{ background: "#E0A526", color: "#1F1F1F" }}>
                <Crown size={20} />
              </span>
              <span style={{ flex: 1, textAlign: "left" }}>
                {premium ? (
                  <>
                    <b>Premium is active</b>
                    <br />
                    Until {shortDate(wallet.premium_until)}. Tap to add 30 days.
                  </>
                ) : (
                  <>
                    <b>Go Premium for R49 a month</b>
                    <br />
                    Full VR tours and no booking fees
                  </>
                )}
              </span>
              <ChevronRight size={18} />
            </button>

            <section aria-label="Your cards" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div className="section-head">
                <h2>Your cards</h2>
                <button type="button" className="link" style={{ border: 0, background: "none", fontSize: 13 }} onClick={() => addCardFrom(null)}>
                  + Add card
                </button>
              </div>
              {wallet.cards.length === 0 ? (
                <button type="button" className="add-dashed" onClick={() => addCardFrom(null)}>
                  <CreditCard size={20} />
                  Add a card for top ups
                </button>
              ) : (
                <div className="card-scroll">
                  {wallet.cards.map((c) => (
                    <div key={c.id} className="saved-card">
                      <CardVisual
                        brand={c.brand}
                        number={`••••••••••••${c.last4}`}
                        holder={c.holder.toUpperCase()}
                        expiry={`${String(c.exp_month).padStart(2, "0")}/${String(c.exp_year).slice(-2)}`}
                      />
                      <button type="button" className="mini-btn" onClick={() => removeCard(c.id)} aria-label={`Remove card ending ${c.last4}`}>
                        <Trash2 size={14} />
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section aria-label="Recent activity" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div className="section-head">
                <h2>Recent activity</h2>
              </div>
              <TransactionList transactions={wallet.transactions} empty="No payments yet. Top up to get started." />
            </section>
          </>
        )}
      </main>

      {sheet === "card" && (
        <AddCardSheet
          onClose={() => setSheet(null)}
          onAdded={(card) => {
            setWallet((w) => ({ ...w, cards: [...w.cards, card] }));
            setSheet(afterCard);
            setAfterCard(null);
            load();
          }}
        />
      )}
      {sheet === "topup" && <TopUpSheet cards={wallet.cards} onClose={() => setSheet(null)} onDone={done} onAddCard={() => addCardFrom("topup")} />}
      {sheet === "premium" && (
        <SubscribeSheet
          balanceCents={wallet.balance_cents}
          cards={wallet.cards}
          premiumUntil={wallet.premium_until}
          onClose={() => setSheet(null)}
          onDone={done}
          onAddCard={() => addCardFrom("premium")}
        />
      )}

      <BottomNav role="visitor" />
    </div>
  );
}