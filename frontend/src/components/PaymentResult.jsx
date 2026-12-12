import { useEffect } from "react";
import { Check, X } from "lucide-react";
import { playDecline, playSuccess } from "../lib/sounds.js";

// Full result screen inside a sheet: animated green tick + chime, or red cross + buzz.
export default function PaymentResult({ ok, title, amount, lines = [], onDone, doneLabel = "Done" }) {
  useEffect(() => {
    if (ok) playSuccess();
    else playDecline();
  }, [ok]);

  return (
    <div className="pay-result">
      <div className={`pay-result-icon ${ok ? "ok" : "fail"}`}>
        {ok ? <Check size={44} strokeWidth={3} /> : <X size={44} strokeWidth={3} />}
      </div>
      <div className="pay-result-title">{title}</div>
      {amount && <div className={`pay-result-amount ${ok ? "" : "fail"}`}>{amount}</div>}
      {lines.map((line) => (
        <div key={line} className="pay-result-line">
          {line}
        </div>
      ))}
      <button type="button" className="btn-dark" style={{ height: 52, width: "100%", marginTop: 8 }} onClick={onDone}>
        {doneLabel}
      </button>
    </div>
  );
}