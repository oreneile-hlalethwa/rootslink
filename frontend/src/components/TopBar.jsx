import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Bell, MessageCircle, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../lib/api.js";
import InboxSheet from "./InboxSheet.jsx";

// Logo on the left, icons on the right. Hosts get a "Host" badge and no search.
// The bell shows posts people shared with you, with a dot when there's something new.
export default function TopBar({ role = "visitor" }) {
  const isHost = role === "host";
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [unseen, setUnseen] = useState(0);
  const [inbox, setInbox] = useState(false);

  useEffect(() => {
    let alive = true;
    const check = () =>
      api("/shares/unseen")
        .then((r) => alive && setUnseen(r.count))
        .catch(() => {});
    check();
    const timer = setInterval(check, 30000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  async function handleLogout() {
    await signOut();
    navigate("/welcome", { replace: true });
  }

  return (
    <header className="top-bar">
      <div className="top-bar-title">
        <h1>RootsLink</h1>
        {isHost && <span className="badge">Host</span>}
      </div>
      <div style={{ display: "flex", gap: 0 }}>
        {!isHost && (
          <button type="button" className="icon-btn" aria-label="Search" onClick={() => navigate("/visitor/explore")}>
            <Search size={22} />
          </button>
        )}
        <button
          type="button"
          className="icon-btn bell"
          aria-label={unseen ? `Shared with you, ${unseen} new` : "Shared with you"}
          onClick={() => {
            setInbox(true);
            setUnseen(0);
          }}
        >
          <Bell size={22} />
          {unseen > 0 && <span className="bell-dot">{unseen > 9 ? "9+" : unseen}</span>}
        </button>
        <button type="button" className="icon-btn" aria-label="Messages">
          <MessageCircle size={22} />
        </button>
        <button type="button" className="icon-btn" aria-label="Log out" title="Log out" onClick={handleLogout}>
          <LogOut size={22} />
        </button>
      </div>
      {inbox && <InboxSheet onClose={() => setInbox(false)} />}
    </header>
  );
}