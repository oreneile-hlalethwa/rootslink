import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { X, Flashlight, Wallet, Check, BadgeCheck } from "lucide-react";

// Sample payment shown after "Enter host code instead" until real QR reading is added
const SAMPLE = { host: "Nomsa Dlamini", initials: "ND", experience: "Cooking class · Today 10:00", price: 250 };

export default function ScanPay() {
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const [cameraState, setCameraState] = useState("starting"); // starting | on | blocked | unsupported
  const [sheet, setSheet] = useState("closed"); // closed | open | paying | paid
  const [balance, setBalance] = useState(850);

  // Open the back camera and show it inside the scan frame. No QR reading yet.
  useEffect(() => {
    let stream;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState("unsupported");
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((s) => {
        stream = s;
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          videoRef.current.play().catch(() => {});
        }
        setCameraState("on");
      })
      .catch(() => setCameraState("blocked"));

    // Turn the camera off when leaving this page
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, []);

  function pay() {
    setSheet("paying");
    setTimeout(() => {
      setBalance((b) => b - SAMPLE.price);
      setSheet("paid");
    }, 1600);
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
        <button type="button" className="icon-btn" aria-label="Turn on flashlight">
          <Flashlight size={22} />
        </button>
      </header>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 24, padding: "0 40px" }}>
        <div className="scan-frame">
          <video ref={videoRef} playsInline muted aria-label="Camera view" />
          {cameraState === "blocked" && (
            <div className="scan-note">Camera access was blocked. Allow it in your browser settings to scan.</div>
          )}
          {cameraState === "unsupported" && <div className="scan-note">This browser can't open the camera.</div>}
          {corner("tl")}
          {corner("tr")}
          {corner("bl")}
          {corner("br")}
          <div className="scan-line" aria-hidden="true" />
        </div>

        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 18, fontWeight: 600 }}>Point at the host's QR code</div>
          <div style={{ marginTop: 6, fontSize: 14, color: "#BDB6AD" }}>Payment details will appear once it's scanned.</div>
        </div>

        <button type="button" className="ghost-btn" onClick={() => setSheet("open")}>
          Enter host code instead
        </button>
      </div>

      <div className="balance-strip">
        <div className="banner-icon" style={{ background: "#3A2A22", color: "#E0A526" }}>
          <Wallet size={20} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 12, color: "#BDB6AD" }}>Wallet balance</div>
          <div style={{ fontSize: 16, fontWeight: 700 }}>R{balance}</div>
        </div>
        <button type="button" className="btn-small" style={{ background: "#E0A526", color: "#1F1F1F" }}>
          Top up
        </button>
      </div>

      {sheet !== "closed" && (
        <div className="sheet-backdrop">
          <div className="sheet" role="dialog" aria-label="Confirm payment">
            <div className="sheet-handle" />

            {sheet === "paid" ? (
              <>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, padding: "16px 0", textAlign: "center" }}>
                  <div className="check-email-icon" style={{ width: 64, height: 64 }}>
                    <Check size={32} strokeWidth={2.5} />
                  </div>
                  <div style={{ fontFamily: "var(--font-heading)", fontSize: 24, fontWeight: 700 }}>Payment sent</div>
                  <div style={{ fontSize: 14, color: "var(--text-muted)" }}>
                    R{SAMPLE.price} paid to {SAMPLE.host}. A receipt is in your wallet.
                  </div>
                </div>
                <button type="button" className="btn-dark" style={{ height: 52 }} onClick={() => navigate("/visitor/home")}>
                  Done
                </button>
              </>
            ) : (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div className="avatar" style={{ background: "#2F5D46", width: 48, height: 48 }}>
                    {SAMPLE.initials}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div className="post-name" style={{ fontSize: 16 }}>
                      {SAMPLE.host}
                      <BadgeCheck size={16} fill="#2F5D46" color="#FFFFFF" aria-label="Verified host" />
                    </div>
                    <div className="booking-detail">{SAMPLE.experience}</div>
                  </div>
                </div>
                <div className="receipt-box">
                  <div className="receipt-row">
                    <span style={{ color: "var(--text-muted)" }}>Experience</span>
                    <span>R{SAMPLE.price}</span>
                  </div>
                  <div className="receipt-row">
                    <span style={{ color: "var(--text-muted)" }}>Booking fee</span>
                    <span>R0 with Premium</span>
                  </div>
                  <div style={{ height: 1, background: "var(--border)" }} />
                  <div className="receipt-row" style={{ fontSize: 16, fontWeight: 700 }}>
                    <span>Total</span>
                    <span>R{SAMPLE.price}</span>
                  </div>
                </div>
                <button type="button" className="btn-primary" onClick={pay} disabled={sheet === "paying"} aria-busy={sheet === "paying"}>
                  {sheet === "paying" && <span className="spinner" aria-hidden="true" />}
                  {sheet === "paying" ? "Paying..." : `Pay R${SAMPLE.price} from wallet`}
                </button>
                <button type="button" className="btn-danger-text" style={{ color: "var(--text-muted)" }} onClick={() => setSheet("closed")}>
                  Cancel
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}