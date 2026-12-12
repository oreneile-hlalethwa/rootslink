import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { X, Wallet, BadgeCheck } from "lucide-react";
import jsQR from "jsqr";
import { api } from "../../lib/api.js";
import { unlockAudio } from "../../lib/sounds.js";
import PaymentResult from "../../components/PaymentResult.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { money, initials } from "../../utils/format.js";

// Host QR codes hold "rootslink:pay:RLXXXXXX". A plain code like "RLXXXXXX" also works.
function readCode(text) {
  const match = /(RL[A-Z0-9]{6})/i.exec(text || "");
  return match ? match[1].toUpperCase() : null;
}

// Amount QR codes hold "rootslink:req:<request id>"
function readRequest(text) {
  const match = /rootslink:req:([0-9a-f-]{36})/i.exec(text || "");
  return match ? match[1] : null;
}

export default function ScanPay() {
  const navigate = useNavigate();
  const toast = useToast();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const scanning = useRef(true);
  const [cameraState, setCameraState] = useState("starting"); // starting | on | blocked | unsupported
  const [balance, setBalance] = useState(null);

  const [sheet, setSheet] = useState("closed"); // closed | code | confirm | request | result
  const [request, setRequest] = useState(null);
  const [result, setResult] = useState(null); // { ok, title, amount, lines }
  const [codeInput, setCodeInput] = useState("");
  const [payee, setPayee] = useState(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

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

  const findRequest = useCallback(async (id) => {
    scanning.current = false;
    setError("");
    setBusy(true);
    try {
      const found = await api(`/pay/requests/${id}`);
      if (found.status !== "pending") {
        const why = { paid: "This has already been paid.", expired: "This QR has expired. Ask the host for a new one.", cancelled: "The host cancelled this request.", declined: "This payment was declined. Ask the host for a new QR." };
        setResult({ ok: false, title: "Can't pay this QR", amount: money(found.amount_cents), lines: [why[found.status]] });
        setSheet("result");
        return;
      }
      setRequest(found);
      setPayee(found.host);
      setSheet("request");
    } catch (err) {
      setResult({ ok: false, title: "QR not recognised", lines: [err.message] });
      setSheet("result");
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
    // Phones with BarcodeDetector (most Android) read QR codes natively and faster; others use jsQR
    const detector = "BarcodeDetector" in window ? new window.BarcodeDetector({ formats: ["qr_code"] }) : null;
    let reading = false;

    function handle(text) {
      const requestId = readRequest(text);
      const code = requestId ? null : readCode(text);
      if (!requestId && !code) return false;
      navigator.vibrate?.(60);
      if (requestId) findRequest(requestId);
      else findHost(code);
      return true;
    }

    async function scanFrame(video) {
      if (reading || !scanning.current || video.readyState < 2 || !video.videoWidth) return;
      reading = true;
      try {
        if (detector) {
          const codes = await detector.detect(video);
          if (codes.some((c) => handle(c.rawValue))) return;
        }
        // Read the middle square of the picture at a good size, where the QR usually is
        const side = Math.min(video.videoWidth, video.videoHeight) * 0.85;
        const sx = (video.videoWidth - side) / 2;
        const sy = (video.videoHeight - side) / 2;
        const size = 600;
        const canvas = canvasRef.current;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(video, sx, sy, side, side, 0, 0, size, size);
        const found = jsQR(ctx.getImageData(0, 0, size, size).data, size, size, { inversionAttempts: "attemptBoth" });
        if (found) handle(found.data);
      } catch {
        // Skip this frame
      } finally {
        reading = false;
      }
    }

    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      .then((s) => {
        stream = s;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = s;
        video.setAttribute("playsinline", "true"); // iPhone needs this to show the camera in the page
        video.play().catch(() => {});
        setCameraState("on");
        timer = setInterval(() => scanFrame(video), 200);
      })
      .catch(() => setCameraState("blocked"));

    // Turn the camera off when leaving this page
    return () => {
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [findHost, findRequest]);

  function close() {
    setSheet("closed");
    setPayee(null);
    setRequest(null);
    setResult(null);
    setAmount("");
    setNote("");
    setError("");
    scanning.current = true;
  }

  function declined(cents) {
    setResult({
      ok: false,
      title: "Payment declined",
      amount: money(cents),
      lines: ["Not enough money in your wallet.", "Top up and try again."],
      topUp: true,
    });
    setSheet("result");
  }

  // Static QR: the visitor types the amount
  async function pay() {
    unlockAudio();
    setError("");
    const rands = Number(amount);
    if (!rands || rands < 1) {
      setError("Enter an amount");
      return;
    }
    const cents = Math.round(rands * 100);
    setBusy(true);
    try {
      const tx = await api("/pay", { method: "POST", body: { code: payee.code, amount_cents: cents, note } });
      paidOk(tx, cents);
    } catch (err) {
      if (err.message === "Insufficient funds") declined(cents);
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // Amount QR: the host set the amount, the visitor just confirms
  async function payRequest() {
    unlockAudio();
    setError("");
    setBusy(true);
    try {
      const tx = await api(`/pay/requests/${request.id}/pay`, { method: "POST" });
      paidOk(tx, request.amount_cents);
    } catch (err) {
      if (err.message === "Insufficient funds") declined(request.amount_cents);
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function paidOk(tx, cents) {
    toast({ amount: money(tx.amount_cents), title: tx.title, detail: tx.detail });
    setBalance((b) => (b === null ? b : b - cents));
    setResult({ ok: true, title: "Payment confirmed", amount: money(cents), lines: [`Paid to ${payee.full_name}`, `Reference ${tx.reference}`] });
    setSheet("result");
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
        <div className="sheet-backdrop" onClick={sheet === "result" ? undefined : close}>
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

            {sheet === "request" && request && payee && (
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
                    <div className="booking-detail">{[payee.community, payee.province].filter(Boolean).join(", ") || "RootsLink host"}</div>
                  </div>
                </div>
                <div className="receipt-box" style={{ alignItems: "center", textAlign: "center" }}>
                  <div style={{ fontSize: 13, color: "var(--text-muted)" }}>{payee.full_name.split(" ")[0]} is asking for</div>
                  <div className="request-amount">{money(request.amount_cents)}</div>
                  {request.note && <div style={{ fontSize: 14 }}>{request.note}</div>}
                </div>
                {error && (
                  <div className="form-message error" role="alert">
                    {error}
                  </div>
                )}
                <button type="button" className="btn-primary" onClick={payRequest} disabled={busy} aria-busy={busy}>
                  {busy && <span className="spinner" aria-hidden="true" />}
                  {busy ? "Paying..." : `Confirm and pay ${money(request.amount_cents)}`}
                </button>
                <button type="button" className="btn-danger-text" style={{ color: "var(--text-muted)" }} onClick={close}>
                  Cancel
                </button>
              </>
            )}

            {sheet === "result" && result && (
              <PaymentResult
                ok={result.ok}
                title={result.title}
                amount={result.amount}
                lines={result.lines}
                doneLabel={result.ok ? "Done" : result.topUp ? "Top up wallet" : "Scan again"}
                onDone={() => (result.ok || result.topUp ? navigate("/visitor/wallet") : close())}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}