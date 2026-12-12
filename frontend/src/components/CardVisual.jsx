// An animated bank card. It fills in as you type and flips to the back while typing the CVV.

export function cardBrand(number = "") {
  const n = number.replace(/\D/g, "");
  if (/^4/.test(n)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(n)) return "Mastercard";
  if (/^3[47]/.test(n)) return "Amex";
  return "";
}

function groups(number) {
  const digits = number.replace(/\D/g, "").padEnd(16, "•").slice(0, 16);
  return digits.match(/.{1,4}/g).join("  ");
}

export default function CardVisual({ number = "", holder = "", expiry = "", cvv = "", flipped = false, brand }) {
  const b = brand || cardBrand(number);
  return (
    <div className="card-3d" aria-hidden="true">
      <div className={`card-inner ${flipped ? "flipped" : ""} ${b ? `brand-${b.toLowerCase()}` : ""}`}>
        <div className="card-face card-front">
          <div className="card-row">
            <div className="card-chip" />
            <span className="card-brand">{b || "RootsLink"}</span>
          </div>
          <div className="card-number">{groups(number)}</div>
          <div className="card-row">
            <div>
              <div className="card-label">Card holder</div>
              <div className="card-value">{holder || "YOUR NAME"}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div className="card-label">Expires</div>
              <div className="card-value">{expiry || "MM/YY"}</div>
            </div>
          </div>
        </div>
        <div className="card-face card-back">
          <div className="card-stripe" />
          <div className="card-cvv-row">
            <div className="card-signature" />
            <div className="card-cvv">{cvv ? "•".repeat(cvv.length) : "CVV"}</div>
          </div>
          <div className="card-back-note">For demo use only. No real money is charged.</div>
        </div>
      </div>
    </div>
  );
}