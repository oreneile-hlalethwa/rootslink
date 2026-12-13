import { ArrowDownLeft, ArrowUpRight, Crown, Landmark, Plus, CalendarCheck, Undo2 } from "lucide-react";
import { money, dateTime } from "../utils/format.js";

const ICONS = { topup: Plus, received: ArrowDownLeft, payment: ArrowUpRight, withdrawal: Landmark, subscription: Crown, booking: CalendarCheck, refund: Undo2 };

// List of wallet transactions. Card charges (like Premium by card) are shown in grey: they don't touch the wallet balance.
export default function TransactionList({ transactions, empty = "No activity yet." }) {
  if (!transactions.length) return <div className="empty-state">{empty}</div>;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {transactions.map((t) => {
        const incoming = t.amount_cents > 0;
        const Icon = ICONS[t.kind] || ArrowUpRight;
        return (
          <div key={t.id} className="tx">
            <div className={`tx-icon ${incoming ? "in" : ""}`}>
              <Icon size={18} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="booking-name">{t.title}</div>
              <div className="booking-detail">
                {t.detail} · {dateTime(t.created_at)}
              </div>
            </div>
            <div className={`tx-amount ${incoming ? "in" : ""}`} style={t.source === "card" && !incoming ? { color: "var(--text-muted)" } : undefined}>
              {money(t.amount_cents, { sign: true })}
            </div>
          </div>
        );
      })}
    </div>
  );
}