import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ShieldCheck, Minus, Plus, Wallet, CreditCard } from "lucide-react";
import PageHeader from "../../components/PageHeader.jsx";
import PaymentResult from "../../components/PaymentResult.jsx";
import AddCardSheet from "../../components/AddCardSheet.jsx";
import { api } from "../../lib/api.js";
import { sized } from "../../lib/upload.js";
import { unlockAudio } from "../../lib/sounds.js";
import { useToast } from "../../context/ToastContext.jsx";
import { money, duration } from "../../utils/format.js";

const weekday = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-ZA", { weekday: "short" });
const dayNum = (iso) => new Date(`${iso}T00:00:00`).getDate();
const month = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-ZA", { month: "short" });
const longDay = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long" });

// Choose a date, time and guests, then pay. The host has 24 hours to accept; if they decline you get it all back.
export default function BookPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [exp, setExp] = useState(null);
  const [avail, setAvail] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [day, setDay] = useState("");
  const [time, setTime] = useState("");
  const [guests, setGuests] = useState(1);
  const [method, setMethod] = useState("wallet");
  const [cardId, setCardId] = useState("");
  const [addingCard, setAddingCard] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  function loadWallet() {
    api("/wallet")
      .then((w) => {
        setWallet(w);
        setCardId((c) => c || w.cards[0]?.id || "");
      })
      .catch(() => {});
  }

  useEffect(() => {
    api(`/experiences/${id}`).then(setExp).catch((e) => setError(e.message));
    api(`/experiences/${id}/availability?days=21`)
      .then((a) => {
        setAvail(a);
        const first = a.days.find((d) => d.open);
        if (first) {
          setDay(first.date);
          setTime(first.slots.find((s) => s.spots_left > 0)?.time || "");
        }
      })
      .catch((e) => setError(e.message));
    loadWallet();
  }, [id]);

  const today = avail?.days.find((d) => d.date === day);
  const slot = today?.slots.find((s) => s.time === time);
  const maxGuests = slot ? slot.spots_left : 1;

  // Keep guests within the spots left at the chosen time
  useEffect(() => {
    if (slot && guests > slot.spots_left) setGuests(Math.max(1, slot.spots_left));
  }, [slot, guests]);

  const price = useMemo(() => {
    if (!exp || !avail) return null;
    const subtotal = exp.price * 100 * guests;
    return { subtotal, fee: avail.booking_fee_cents, total: subtotal + avail.booking_fee_cents };
  }, [exp, avail, guests]);

  function pickDay(d) {
    setDay(d.date);
    setTime(d.slots.find((s) => s.spots_left > 0)?.time || "");
    setError("");
  }

  async function book() {
    unlockAudio();
    setError("");
    if (method === "wallet" && wallet && wallet.balance_cents < price.total) {
      setResult({ ok: false });
      return;
    }
    setBusy(true);
    try {
      const b = await api("/bookings", {
        method: "POST",
        body: { experience_id: id, date: day, time, guests, method, card_id: method === "card" ? cardId : null },
      });
      toast({ amount: money(-b.total_cents, { sign: true }), title: "Booking request sent", detail: "Refunded in full if the host can't take it" });
      setResult({ ok: true, booking: b });
    } catch (err) {
      if (err.message === "Insufficient funds") setResult({ ok: false });
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <div className="screen" style={{ justifyContent: "center", padding: 24 }}>
        {result.ok ? (
          <PaymentResult
            ok
            title="Request sent"
            amount={money(result.booking.total_cents)}
            lines={[`${result.booking.host.full_name} has 24 hours to confirm.`, `${longDay(result.booking.date)} at ${result.booking.time}`, `Reference ${result.booking.reference}`]}
            doneLabel="See my trips"
            onDone={() => navigate("/visitor/trips", { replace: true })}
          />
        ) : (
          <PaymentResult
            ok={false}
            title="Insufficient funds"
            amount={price ? money(price.total) : ""}
            lines={["Your wallet doesn't have enough for this booking.", "Top up, or pay with a card instead."]}
            doneLabel="Try again"
            onDone={() => setResult(null)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="screen">
      <PageHeader title="Book your visit" onBack={() => navigate(-1)} />

      <main className="screen-body host-body" style={{ gap: 18 }}>
        {exp && (
          <div className="book-exp">
            {exp.image_url ? <img src={sized(exp.image_url, 160)} alt="" /> : <span className="book-exp-empty">{exp.category}</span>}
            <span style={{ flex: 1, minWidth: 0 }}>
              <b>{exp.title}</b>
              <span className="mention-role">
                {exp.host.full_name} · {duration(exp.duration_minutes)}
              </span>
            </span>
          </div>
        )}

        {!avail && !error && <div className="empty-state">Loading dates...</div>}

        {avail && (
          <>
            <section aria-label="Date">
              <h2 className="book-h">Date</h2>
              <div className="date-strip">
                {avail.days.map((d) => (
                  <button
                    key={d.date}
                    type="button"
                    className={`date-chip ${d.date === day ? "on" : ""}`}
                    disabled={!d.open}
                    aria-pressed={d.date === day}
                    onClick={() => pickDay(d)}
                  >
                    <span>{weekday(d.date)}</span>
                    <b>{dayNum(d.date)}</b>
                    <span>{d.open ? month(d.date) : d.slots.length ? "Full" : "Closed"}</span>
                  </button>
                ))}
              </div>
            </section>

            {today && (
              <section aria-label="Time">
                <h2 className="book-h">Time</h2>
                <div className="time-row">
                  {today.slots.map((s) => (
                    <button
                      key={s.time}
                      type="button"
                      className={`time-chip ${s.time === time ? "on" : ""}`}
                      disabled={s.spots_left === 0}
                      aria-pressed={s.time === time}
                      onClick={() => setTime(s.time)}
                    >
                      {s.time}
                      <span>{s.spots_left === 0 ? "Full" : `${s.spots_left} left`}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section aria-label="Guests" className="guests-row">
              <span>
                <b style={{ display: "block", fontSize: 15 }}>Guests</b>
                <span className="mention-role">{slot ? `${slot.spots_left} spots left at ${time}` : `Up to ${avail.max_guests}`}</span>
              </span>
              <span className="stepper">
                <button type="button" aria-label="Fewer guests" onClick={() => setGuests((g) => Math.max(1, g - 1))} disabled={guests <= 1}>
                  <Minus size={18} />
                </button>
                <b aria-live="polite">{guests}</b>
                <button type="button" aria-label="More guests" onClick={() => setGuests((g) => Math.min(maxGuests, g + 1))} disabled={guests >= maxGuests}>
                  <Plus size={18} />
                </button>
              </span>
            </section>

            <section aria-label="Pay with">
              <h2 className="book-h">Pay with</h2>
              <div className="option-list">
                <label className={`option ${method === "wallet" ? "active" : ""}`}>
                  <input type="radio" name="pay" checked={method === "wallet"} onChange={() => setMethod("wallet")} />
                  <Wallet size={20} />
                  <span style={{ flex: 1 }}>Wallet</span>
                  <span className="menu-detail">{wallet ? `${money(wallet.balance_cents)} available` : "..."}</span>
                </label>
                <label className={`option ${method === "card" ? "active" : ""}`}>
                  <input type="radio" name="pay" checked={method === "card"} onChange={() => setMethod("card")} />
                  <CreditCard size={20} />
                  <span style={{ flex: 1 }}>Card</span>
                </label>
                {method === "card" &&
                  (wallet?.cards.length ? (
                    <select className="select-plain" value={cardId} onChange={(e) => setCardId(e.target.value)} aria-label="Choose a card">
                      {wallet.cards.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.brand} •••• {c.last4}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <button type="button" className="btn-light" onClick={() => setAddingCard(true)}>
                      Add a card
                    </button>
                  ))}
              </div>
            </section>

            {price && (
              <section aria-label="Price" className="price-box">
                <div>
                  <span>
                    {money(exp.price * 100)} × {guests} {guests === 1 ? "guest" : "guests"}
                  </span>
                  <span>{money(price.subtotal)}</span>
                </div>
                <div>
                  <span>Booking fee</span>
                  <span>{price.fee ? money(price.fee) : "Free with Premium"}</span>
                </div>
                <hr />
                <div className="total">
                  <span>Total</span>
                  <span>{money(price.total)}</span>
                </div>
              </section>
            )}
          </>
        )}

        {error && (
          <div className="form-message error" role="alert">
            {error}
          </div>
        )}
      </main>

      <footer className="book-foot">
        <div className="secure-note">
          <ShieldCheck size={16} style={{ flexShrink: 0 }} />
          {exp ? `${exp.host.full_name.split(" ")[0]} confirms within 24 hours. If they can't, you get everything back.` : "The host confirms within 24 hours."}
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={book}
          disabled={busy || !day || !time || !price || (method === "card" && !cardId)}
          aria-busy={busy}
        >
          {busy && <span className="spinner" aria-hidden="true" />}
          {busy ? "Sending request..." : price ? `Request to book · ${money(price.total)}` : "Request to book"}
        </button>
      </footer>

      {addingCard && (
        <AddCardSheet
          onClose={() => setAddingCard(false)}
          onAdded={(card) => {
            setAddingCard(false);
            setCardId(card.id);
            loadWallet();
          }}
        />
      )}
    </div>
  );
}