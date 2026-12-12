import { useEffect, useRef, useState } from "react";
import { Delete, Loader } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import BottomSheet from "./BottomSheet.jsx";
import PaymentResult from "./PaymentResult.jsx";
import { api } from "../lib/api.js";
import { unlockAudio } from "../lib/sounds.js";
import { useToast } from "../context/ToastContext.jsx";
import { money } from "../utils/format.js";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "del"];

// Host types an amount, shows a QR with that amount, and waits for the visitor to pay.
// The screen checks every 2 seconds and plays a sound when it's paid or declined.
export default function RequestSheet({ onClose, onPaid }) {
  const toast = useToast();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [request, setRequest] = useState(null);
  const [result, setResult] = useState(null); // null | paid | declined | expired | cancelled
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef(null);

  function press(key) {
    setError("");
    setAmount((a) => {
      if (key === "del") return a.slice(0, -1);
      if (key === "." && (a.includes(".") || a === "")) return a;
      if (a.includes(".") && a.split(".")[1].length >= 2) return a;
      if (a === "0" && key !== ".") return key;
      const next = a + key;
      return Number(next) > 10000 ? a : next;
    });
  }

  async function create() {
    unlockAudio(); // the tap lets the phone play the sound later
    const cents = Math.round(Number(amount) * 100);
    if (!cents || cents < 100) {
      setError("Enter at least R1");
      return;
    }
    setBusy(true);
    try {
      setRequest(await api("/pay/requests", { method: "POST", body: { amount_cents: cents, note } }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // Check the request every 2 seconds until it's paid, declined or expired
  useEffect(() => {
    if (!request || result) return undefined;
    timer.current = setInterval(async () => {
      try {
        const latest = await api(`/pay/requests/${request.id}`);
        if (latest.status !== "pending") {
          clearInterval(timer.current);
          setRequest(latest);
          setResult(latest.status);
          if (latest.status === "paid") {
            const fee = Math.round(latest.amount_cents * 0.05);
            toast({ amount: money(latest.amount_cents - fee, { sign: true }), title: `From ${latest.paid_by_name}`, detail: latest.note || "QR payment" });
            onPaid?.();
          }
        }
      } catch {
        // Network blip: try again on the next tick
      }
    }, 2000);
    return () => clearInterval(timer.current);
  }, [request, result, toast, onPaid]);

  async function cancel() {
    clearInterval(timer.current);
    if (request && !result) await api(`/pay/requests/${request.id}/cancel`, { method: "POST" }).catch(() => {});
    onClose();
  }

  function again() {
    setRequest(null);
    setResult(null);
    setAmount("");
    setNote("");
  }

  // ---------- result ----------
  if (result === "paid") {
    const fee = Math.round(request.amount_cents * 0.05);
    return (
      <BottomSheet title="Payment received" onClose={onClose}>
        <PaymentResult
          ok
          title="Payment received"
          amount={money(request.amount_cents)}
          lines={[`From ${request.paid_by_name}`, `You get ${money(request.amount_cents - fee)} after the 5% fee`, `Reference ${request.reference}`]}
          onDone={onClose}
        />
      </BottomSheet>
    );
  }
  if (result) {
    const lines = {
      declined: [`${request.paid_by_name} doesn't have enough in their wallet.`, "Ask them to top up, then make a new QR."],
      expired: ["This QR was open for 15 minutes without being paid."],
      cancelled: ["This request was cancelled."],
    }[result] || [];
    return (
      <BottomSheet title="Payment declined" onClose={onClose}>
        <PaymentResult ok={false} title={result === "declined" ? "Payment declined" : "Request closed"} amount={money(request.amount_cents)} lines={lines} onDone={again} doneLabel="New request" />
      </BottomSheet>
    );
  }

  // ---------- waiting for the visitor ----------
  if (request) {
    return (
      <BottomSheet title="Scan to pay" onClose={cancel}>
        <div className="request-qr">
          <div className="request-amount">{money(request.amount_cents)}</div>
          {request.note && <div className="booking-detail">{request.note}</div>}
          <div className="qr-frame qr-pulse">
            <QRCodeCanvas value={`rootslink:req:${request.id}`} size={230} level="M" marginSize={2} fgColor="#1F1F1F" bgColor="#FFFFFF" />
          </div>
          <div className="waiting">
            <Loader size={16} className="spin" />
            Waiting for the visitor to confirm...
          </div>
        </div>
        <button type="button" className="btn-danger-text" onClick={cancel}>
          Cancel request
        </button>
      </BottomSheet>
    );
  }

  // ---------- choose an amount ----------
  return (
    <BottomSheet title="Request an amount" onClose={onClose}>
      <div className="keypad-display">
        <span>R</span>
        {amount || "0"}
      </div>
      <input className="note-input" maxLength={80} placeholder="What's it for? (optional)" value={note} onChange={(e) => setNote(e.target.value)} aria-label="What's it for" />
      <div className="keypad">
        {KEYS.map((k) => (
          <button key={k} type="button" className="key" onClick={() => press(k)} aria-label={k === "del" ? "Delete" : k}>
            {k === "del" ? <Delete size={22} /> : k}
          </button>
        ))}
      </div>
      {error && (
        <div className="form-message error" role="alert">
          {error}
        </div>
      )}
      <button type="button" className="btn-primary" onClick={create} disabled={busy || !Number(amount)} aria-busy={busy}>
        {busy && <span className="spinner" aria-hidden="true" />}
        {busy ? "Making QR..." : `Show QR for ${money(Math.round((Number(amount) || 0) * 100))}`}
      </button>
    </BottomSheet>
  );
}