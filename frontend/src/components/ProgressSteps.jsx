import { ChevronLeft } from "lucide-react";

// Back arrow, "Step X of Y" and the progress bars used on sign up screens
export default function ProgressSteps({ step, total, onBack }) {
  return (
    <>
      <div className="step-header">
        <button type="button" className="back-btn" aria-label="Back" onClick={onBack}>
          <ChevronLeft size={24} />
        </button>
        <span className="step-count">
          Step {step} of {total}
        </span>
      </div>

      <div
        className="step-bars"
        role="progressbar"
        aria-label="Sign up progress"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={step}
        style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: total }, (_, i) => (
          <div key={i} className={`step-bar ${i < step ? "filled" : ""}`} />
        ))}
      </div>
    </>
  );
}