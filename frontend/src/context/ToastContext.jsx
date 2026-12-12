import { createContext, useCallback, useContext, useRef, useState } from "react";
import { Sprout } from "lucide-react";

const ToastContext = createContext(null);

// Bank-style notification that slides down and disappears after 3 seconds.
// Usage: const toast = useToast(); toast({ title: "Wallet top up", amount: "-R500.00", detail: "Visa •••• 4242" })
export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const show = useCallback((next) => {
    clearTimeout(timer.current);
    setToast({ ...next, key: Date.now() });
    timer.current = setTimeout(() => setToast(null), 3000);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <div key={toast.key} className="toast" role="status" aria-live="polite">
          <div className="toast-icon">
            <Sprout size={18} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="toast-top">
              <span>RootsLink</span>
              <span>now</span>
            </div>
            <div className="toast-title">
              {toast.amount && <span className={`toast-amount ${toast.amount.startsWith("+") ? "in" : ""}`}>{toast.amount}</span>}
              {toast.title}
            </div>
            {toast.detail && <div className="toast-detail">{toast.detail}</div>}
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}