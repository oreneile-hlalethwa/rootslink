import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Bell, MessageCircle, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../lib/api.js";
import InboxSheet from "./InboxSheet.jsx";

// Logo on the left, icons on the right. Hosts get a "Host" badge and no search.
// Bell = notifications, speech bubble = messages. Both show a red count when something is new.
export default function TopBar({ role = "visitor" }) {
  const isHost = role === "host";
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [bell, setBell] = useState(0);
  const [chats, setChats] = useState(0);
  const [inbox, setInbox] = useState(false);

  useEffect(() => {
    let alive = true;
    const check = () => {
      api("/notifications/unread")
        .then((r) => alive && setBell(r.count))
        .catch(() => {});
      api("/chats/unread")
        .then((r) => alive && setChats(r.count))
        .catch(() => {});
    };
    check();
    const timer = setInterval(check, 20000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  async function handleLogout() {
    await signOut();
    navigate("/welcome", { replace: true });
  }

  const badge = (n) => n > 0 && <span className="bell-dot">{n > 9 ? "9+" : n}</span>;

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
          aria-label={bell ? `Notifications, ${bell} new` : "Notifications"}
          onClick={() => {
            setInbox(true);
            setBell(0);
          }}
        >
          <Bell size={22} />
          {badge(bell)}
        </button>
        <button type="button" className="icon-btn bell" aria-label={chats ? `Messages, ${chats} unread` : "Messages"} onClick={() => navigate("/messages")}>
          <MessageCircle size={22} />
          {badge(chats)}
        </button>
        <button type="button" className="icon-btn" aria-label="Log out" title="Log out" onClick={handleLogout}>
          <LogOut size={22} />
        </button>
      </div>
      {inbox && <InboxSheet onClose={() => setInbox(false)} />}
    </header>
  );
}