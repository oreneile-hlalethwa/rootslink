import { useState } from "react";
import { Search, Check, Link2, Share2, BadgeCheck } from "lucide-react";
import BottomSheet from "./BottomSheet.jsx";
import Avatar from "./Avatar.jsx";
import { api } from "../lib/api.js";
import useUserSearch from "../hooks/useUserSearch.js";
import { useToast } from "../context/ToastContext.jsx";

// Send a post to people in the app (type a name and they appear), or share the link outside the app.
export default function ShareSheet({ post, onClose }) {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState([]); // [{ id, full_name, avatar_url }]
  const [sending, setSending] = useState(false);
  const { results, loading } = useUserSearch(query);

  const link = `${window.location.origin}/post/${post.id}`;

  function toggle(user) {
    setPicked((list) => (list.some((u) => u.id === user.id) ? list.filter((u) => u.id !== user.id) : [...list, user]));
  }

  async function send() {
    setSending(true);
    try {
      const result = await api(`/posts/${post.id}/share`, { method: "POST", body: { to_user_ids: picked.map((u) => u.id) } });
      const { sent, skipped } = result;
      if (sent.length) {
        toast({
          title: "Sent in Messages",
          detail:
            (sent.length === 1 ? `To ${sent[0]}` : `To ${sent.length} people`) +
            (skipped.length ? `. Couldn't send to ${skipped.map((s) => s.name).join(", ")}` : ""),
        });
      } else {
        toast({ title: "Not sent", detail: skipped[0]?.reason || "No one to send to" });
      }
      onClose();
    } catch (err) {
      toast({ title: "Couldn't share", detail: err.message });
      setSending(false);
    }
  }

  async function shareOutside() {
    try {
      if (navigator.share) {
        await navigator.share({ title: `${post.author.full_name} on RootsLink`, text: post.caption.slice(0, 100), url: link });
      } else {
        await navigator.clipboard.writeText(link);
        toast({ title: "Link copied" });
      }
    } catch {
      // The person closed the share menu
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      toast({ title: "Link copied" });
    } catch {
      toast({ title: "Couldn't copy the link" });
    }
  }

  return (
    <BottomSheet title="Share" onClose={onClose}>
      <div className="search-box" style={{ margin: 0 }}>
        <Search size={18} color="#9A9A9A" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type a name" aria-label="Search people" autoFocus />
      </div>

      {picked.length > 0 && (
        <div className="picked-row">
          {picked.map((u) => (
            <button key={u.id} type="button" className="picked-chip" onClick={() => toggle(u)}>
              {u.full_name.split(" ")[0]} ×
            </button>
          ))}
        </div>
      )}

      <div className="people-list">
        {query.trim() === "" && <div className="booking-detail">Start typing to find people on RootsLink.</div>}
        {query.trim() !== "" && !loading && results.length === 0 && <div className="booking-detail">No one found with that name.</div>}
        {results.map((u) => {
          const on = picked.some((p) => p.id === u.id);
          return (
            <button key={u.id} type="button" className={`person ${on ? "on" : ""}`} onClick={() => toggle(u)}>
              <Avatar name={u.full_name} url={u.avatar_url} size={40} />
              <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                <span className="mention-name">
                  {u.full_name}
                  {u.verification_status === "verified" && <BadgeCheck size={14} fill="#2F5D46" color="#FFFFFF" />}
                </span>
                <span className="mention-role">{[u.role === "host" ? "Host" : "Visitor", u.community].filter(Boolean).join(" · ")}</span>
              </span>
              <span className={`pick-dot ${on ? "on" : ""}`}>{on && <Check size={14} strokeWidth={3} />}</span>
            </button>
          );
        })}
      </div>

      {picked.length > 0 ? (
        <button type="button" className="btn-primary" onClick={send} disabled={sending} aria-busy={sending}>
          {sending && <span className="spinner" aria-hidden="true" />}
          {sending ? "Sending..." : `Send to ${picked.length === 1 ? picked[0].full_name.split(" ")[0] : `${picked.length} people`}`}
        </button>
      ) : (
        <div className="btn-grid">
          <button type="button" className="btn-light" onClick={copyLink}>
            <Link2 size={18} />
            Copy link
          </button>
          <button type="button" className="btn-light" onClick={shareOutside}>
            <Share2 size={18} />
            More apps
          </button>
        </div>
      )}
    </BottomSheet>
  );
}