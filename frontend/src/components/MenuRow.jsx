import { ChevronRight } from "lucide-react";

// One row in a profile menu: icon, label, optional detail on the right
export default function MenuRow({ Icon, label, detail, danger = false, onClick }) {
  return (
    <button type="button" className={`menu-row ${danger ? "danger" : ""}`} onClick={onClick}>
      <Icon size={20} />
      <span style={{ flex: 1 }}>{label}</span>
      {detail && <span className="menu-detail">{detail}</span>}
      {!danger && <ChevronRight size={18} color="#9A9A9A" />}
    </button>
  );
}