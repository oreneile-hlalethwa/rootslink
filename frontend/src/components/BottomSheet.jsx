import { createPortal } from "react-dom";
import { X } from "lucide-react";

// A panel that slides up from the bottom. Tapping the dark area or X closes it.
// It's drawn at the end of the page (portal) so headers and the bottom bar never cover it.
export default function BottomSheet({ title, onClose, children }) {
  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <X size={22} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}