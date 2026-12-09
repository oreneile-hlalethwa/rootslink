import { ChevronLeft } from "lucide-react";

// Title bar for inner pages. Pass onBack to show a back arrow, and children for buttons on the right.
export default function PageHeader({ title, onBack, children }) {
  return (
    <header className="page-header">
      <div style={{ display: "flex", alignItems: "center", gap: 4, minWidth: 0 }}>
        {onBack && (
          <button type="button" className="back-btn" aria-label="Back" onClick={onBack}>
            <ChevronLeft size={24} />
          </button>
        )}
        <h1>{title}</h1>
      </div>
      {children}
    </header>
  );
}