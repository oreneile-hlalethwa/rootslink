import { Search, Bell, MessageCircle } from "lucide-react";

// Logo on the left, icons on the right. Hosts get a "Host" badge and no search.
export default function TopBar({ role = "visitor" }) {
  const isHost = role === "host";

  return (
    <header className="top-bar">
      <div className="top-bar-title">
        <h1>RootsLink</h1>
        {isHost && <span className="badge">Host</span>}
      </div>
      <div style={{ display: "flex", gap: 4 }}>
        {!isHost && (
          <button type="button" className="icon-btn" aria-label="Search">
            <Search size={24} />
          </button>
        )}
        <button type="button" className="icon-btn" aria-label="Notifications">
          <Bell size={24} />
        </button>
        <button type="button" className="icon-btn" aria-label="Messages">
          <MessageCircle size={24} />
        </button>
      </div>
    </header>
  );
}