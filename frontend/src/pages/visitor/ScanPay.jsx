import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { X, Wallet, Check, BadgeCheck } from "lucide-react";
import jsQR from "jsqr";
import { api } from "../../lib/api.js";
import { useToast } from "../../context/ToastContext.jsx";
import { money, initials } from "../../utils/format.js";

// Host QR codes hold "rootslink:pay:RLXXXXXX". A plain code like "RLXXXXXX" also works.
function readCode(text) {
  const match = /(RL[A-Z0-9]{6})/i.exec(text || "");
  return match ? match[1].toUpperCase() : null;
}

export default function ScanPay() {
  const navigate = useNavigate();
  const toast = useToast();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const scanning = useRef(true);
  const [cameraState, setCameraState] = useState("starting"); // starting | on | blocked | unsupported
  const [balance, setBalance] = useState(null);

  const [sheet, setSheet] = useState("closed"); // closed | code | confirm | paid
  const [codeInput, setCodeInput] = useState("");
  const [payee, setPayee] = useState(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [paid, setPaid] = useState(null);

  useEffect(() => {
    api("/wallet")
      .then((w) => setBalance(w.balance_cents))
      .catch(() => {});
  }, []);

  const findHost = useCallback(async (code) => {
    scanning.current = false;
    setError("");
    setBusy(true);
    try {
      const found = await api(`/pay/${code}`);
      setPayee(found);
      setSheet("confirm");
    } catch (err) {
      setError(err.message);
      setSheet("code");
      setCodeInput(code);
    } finally {
      setBusy(false);
    }
  }, []);

  // Open the back camera and look for a QR code a few times a second
  useEffect(() => {
    let stream;
    let timer;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState("unsupported");
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((s) => {
        stream = s;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = s;
        video.play().catch(() => {});
        setCameraState("on");

        timer = setInterval(() => {
          if (!scanning.current || video.readyState < 2) return;
          const canvas = canvasRef.current;
          const w = 320;
          const h = Math.round((video.videoHeight / video.videoWidth) * w) || 320;
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(video, 0, 0, w, h);
          const found = jsQR(ctx.getImageData(0, 0, w, h).data, w, h);
          const code = readCode(found?.data);
          if (code) {
            navigator.vibrate?.(60);
            findHost(code);
          }
        }, 250);
      })
      .catch(() => setCameraState("blocked"));

    // Turn the camera off when leaving this page
    return () => {
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [findHost]);

  function close() {
    setSheet("closed");
    setPayee(null);
    setAmount("");
    setNote("");
    setError("");
    scanning.current = true;
  }

  async function pay() {
    setError("");
    const rands = Number(amount);
    if (!rands || rands < 1) {
      setError("Enter an amount");
      return;
    }
    const cents = Math.round(rands * 100);
    if (balance !== null && cents > balance) {
      setError("Insufficient funds. Top up your wallet first.");
      return;
    }
    setBusy(true);
    try {
      const tx = await api("/pay", { method: "POST", body: { code: payee.code, amount_cents: cents, note } });
      toast({ amount: money(tx.amount_cents), title: tx.title, detail: note || "QR payment" });
      setBalance((b) => (b === null ? b : b - cents));
      setPaid(tx);
      setSheet("paid");
    } catch (err) {
      setError(err.message === "Insufficient funds" ? "Insufficient funds. Top up your wallet first." : err.message);
    } finally {
      setBusy(false);
    }
  }

  const corner = (pos) => {
    const r = 28;
    const styles = {
      tl: { left: 0, top: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: r },
      tr: { right: 0, top: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: r },
      bl: { left: 0, bottom: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: r },
      br: { right: 0, bottom: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: r },
    };
    return <div className="scan-corner" style={styles[pos]} />;
  };

  return (
    <div className="scan-screen">
      <header className="scan-header">
        <button type="button" className="icon-btn" aria-label="Close" onClick={() => navigate(-1)}>
          <X size={24} />
        </button>
        Scan to pay
        <span style={{ width: 40 }} />
      </header>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 24, padding: "0 40px" }}>
        <div className="scan-frame">
          <video ref={videoRef} playsInline muted aria-label="Camera view" />
          <canvas ref={canvasRef} hidden />
          {cameraState === "blocked" && (
            <div className="scan-note">Camera access was blocked. Allow it in your browser settings, or enter the host code below.</div>
          )}
          {cameraState === "unsupported" && <div className="scan-note">This browser can't open the camera. Enter the host code below.</div>}
          {corner("tl")}
          {corner("tr")}
          {corner("bl")}
          {corner("br")}
          <div className="scan-line" aria-hidden="true" />
        </div>

        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 18, fontWeight: 600 }}>{busy && sheet === "closed" ? "Finding host..." : "Point at the host's QR code"}</div>
          <div style={{ marginTop: 6, fontSize: 14, color: "#BDB6AD" }}>Payment details will appear once it's scanned.</div>
        </div>

        <button
          type="button"
          className="ghost-btn"
          onClick={() => {
            scanning.current = false;
            setSheet("code");
          }}
        >
          Enter host code instead
        </button>
      </div>

      <div className="balance-strip">
        <div className="banner-icon" style={{ background: "#3A2A22", color: "#E0A526" }}>
          <Wallet size={20} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 12, color: "#BDB6AD" }}>Wallet balance</div>
          <div style={{ fontSize: 16, fontWeight: 700 }}>{balance === null ? "..." : money(balance)}</div>
        </div>
        <button type="button" className="btn-small" style={{ background: "#E0A526", color: "#1F1F1F" }} onClick={() => navigate("/visitor/wallet")}>
          Top up
        </button>
      </div>

      {sheet !== "closed" && (
        <div className="sheet-backdrop" onClick={sheet === "paid" ? undefined : close}>
          <div className="sheet" role="dialog" aria-label="Pay a host" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />

            {sheet === "code" && (
              <form
                className="form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const code = readCode(codeInput);
                  if (!code) setError("Host codes start with RL and have 8 characters");
                  else findHost(code);
                }}
              >
                <h2 style={{ margin: 0, fontSize: 20 }}>Enter host code</h2>
                <div className="field">
                  <label htmlFor="host-code">Host code</label>
                  <input
                    id="host-code"
                    autoCapitalize="characters"
                    autoComplete="off"
                    placeholder="Printed under the host's QR"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                    className="code-input"
                    maxLength={8}
                  />
                </div>
                {error && <div className="form-message error">{error}</div>}
                <button type="submit" className="btn-primary" disabled={busy} aria-busy={busy}>
                  {busy && <span className="spinner" aria-hidden="true" />}
                  {busy ? "Finding host..." : "Continue"}
                </button>
                <button type="button" className="btn-danger-text" style={{ color: "var(--text-muted)" }} onClick={close}>
                  Cancel
                </button>
              </form>
            )}

            {sheet === "confirm" && payee && (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div className="avatar" style={{ background: "#2F5D46", width: 48, height: 48 }}>
                    {initials(payee.full_name)}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div className="post-name" style={{ fontSize: 16 }}>
                      {payee.full_name}
                      {payee.verified && <BadgeCheck size={16} fill="#2F5D46" color="#FFFFFF" aria-label="Verified host" />}
                    </div>
                    <div className="booking-detail">{[payee.community, payee.province].filter(Boolean).join(", ") || `Host code ${payee.code}`}</div>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="pay-amount">Amount (R)</label>
                  <input id="pay-amount" type="number" inputMode="decimal" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} className="amount-input" autoFocus />
                </div>
                <div className="field">
                  <label htmlFor="pay-note">
                    What's it for <span className="optional">(optional)</span>
                  </label>
                  <input id="pay-note" maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Experience or item" />
                </div>
                {error && (
                  <div className="form-message error" role="alert">
                    {error}
                  </div>
                )}
                <button type="button" className="btn-primary" onClick={pay} disabled={busy} aria-busy={busy}>
                  {busy && <span className="spinner" aria-hidden="true" />}
                  {busy ? "Paying..." : `Pay ${money(Math.round((Number(amount) || 0) * 100))} from wallet`}
                </button>
                <button type="button" className="btn-danger-text" style={{ color: "var(--text-muted)" }} onClick={close}>
                  Cancel
                </button>
              </>
            )}

            {sheet === "paid" && paid && (
              <>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, padding: "16px 0", textAlign: "center" }}>
                  <div className="check-email-icon" style={{ width: 64, height: 64 }}>
                    <Check size={32} strokeWidth={2.5} />
                  </div>
                  <div style={{ fontFamily: "var(--font-heading)", fontSize: 24, fontWeight: 700 }}>Payment sent</div>
                  <div style={{ fontSize: 14, color: "var(--text-muted)" }}>
                    {money(-paid.amount_cents)} paid to {payee.full_name}.
                    <br />
                    Reference {paid.reference}
                  </div>
                </div>
                <button type="button" className="btn-dark" style={{ height: 52 }} onClick={() => navigate("/visitor/wallet")}>
                  Done
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}