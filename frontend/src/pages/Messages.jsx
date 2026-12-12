import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, BadgeCheck, X } from "lucide-react";
import PageHeader from "../components/PageHeader.jsx";
import BottomNav from "../components/BottomNav.jsx";
import Avatar from "../components/Avatar.jsx";
import { api } from "../lib/api.js";
import useUserSearch from "../hooks/useUserSearch.js";
import { useAuth } from "../context/AuthContext.jsx";
import { timeAgo } from "../utils/format.js";

function Name({ user }) {
  return (
    <span className="mention-name">
      {user.full_name}
      {user.role === "host" && user.verification_status === "verified" && (
        <BadgeCheck size={15} fill="#2F5D46" color="#FFFFFF" aria-label="Verified host" />
      )}
    </span>
  );
}

// Chats list with search. "Requests" holds messages from visitors you haven't accepted yet.
export default function Messages() {
  const navigate = useNavigate();
  const { role } = useAuth();
  const [box, setBox] = useState("inbox");
  const [chats, setChats] = useState(null);
  const [requests, setRequests] = useState([]);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const { results, loading } = useUserSearch(query);

  useEffect(() => {
    let alive = true;
    const load = () => {
      api("/chats")
        .then((list) => alive && setChats(list))
        .catch(() => alive && setChats([]));
      api("/chats?box=requests")
        .then((list) => alive && setRequests(list))
        .catch(() => {});
    };
    load();
    const timer = setInterval(load, 8000); // keep the list fresh while it's open
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  const list = box === "inbox" ? chats : requests;

  return (
    <div className="screen">
      <PageHeader title="Messages" onBack={() => navigate(-1)} />

      <main className="screen-body">
        <div className="msg-search">
          <div className="search-box" style={{ margin: 0, flex: 1 }}>
            <Search size={18} color="#9A9A9A" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setSearching(true)}
              placeholder="Search hosts and visitors"
              aria-label="Search people"
            />
            {query && (
              <button type="button" className="icon-btn" style={{ width: 28, height: 28 }} aria-label="Clear" onClick={() => setQuery("")}>
                <X size={16} />
              </button>
            )}
          </div>
          {searching && (
            <button
              type="button"
              className="link"
              style={{ border: 0, background: "none", fontSize: 14 }}
              onClick={() => {
                setSearching(false);
                setQuery("");
              }}
            >
              Cancel
            </button>
          )}
        </div>

        {searching ? (
          <div className="people-list" style={{ maxHeight: "none", padding: "0 12px" }}>
            {query.trim() === "" && <div className="empty-state">Type a name to start a chat.</div>}
            {query.trim() !== "" && !loading && results.length === 0 && <div className="empty-state">No one found with that name.</div>}
            {results.map((u) => (
              <button key={u.id} type="button" className="person" onClick={() => navigate(`/messages/${u.id}`)}>
                <Avatar name={u.full_name} url={u.avatar_url} size={44} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <Name user={u} />
                  <span className="mention-role">{[u.role === "host" ? "Host" : "Visitor", u.community].filter(Boolean).join(" · ")}</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="msg-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={box === "inbox"} className={box === "inbox" ? "on" : ""} onClick={() => setBox("inbox")}>
                Chats
              </button>
              <button type="button" role="tab" aria-selected={box === "requests"} className={box === "requests" ? "on" : ""} onClick={() => setBox("requests")}>
                Requests{requests.length > 0 && <span className="tab-count">{requests.length}</span>}
              </button>
            </div>

            {list === null && <div className="empty-state">Loading...</div>}
            {list?.length === 0 && (
              <div className="empty-state">
                {box === "inbox"
                  ? role === "host"
                    ? "No messages yet. When visitors message you, the chats show up here."
                    : "No chats yet. Search for a host to ask about an experience."
                  : "No requests. Messages from visitors you haven't chatted with wait here."}
              </div>
            )}
            <div className="chat-list">
              {list?.map((c) => (
                <button key={c.other.id} type="button" className={`chat-row ${c.unread ? "unread" : ""}`} onClick={() => navigate(`/messages/${c.other.id}`)}>
                  <Avatar name={c.other.full_name} url={c.other.avatar_url} size={52} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <Name user={c.other} />
                    <span className="chat-preview">
                      {c.last_from_me ? "You: " : ""}
                      {c.last_preview}
                    </span>
                  </span>
                  <span className="chat-meta">
                    <span>{c.last_message_at ? timeAgo(c.last_message_at) : ""}</span>
                    {c.unread && <span className="unread-dot" aria-label="Unread" />}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </main>

      <BottomNav role={role || "visitor"} />
    </div>
  );
}