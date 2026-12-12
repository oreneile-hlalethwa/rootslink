import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ChevronLeft, BadgeCheck, Ellipsis, SendHorizontal, X, Ban, Flag, Trash2, Play, Eraser, ShieldCheck } from "lucide-react";
import Avatar from "../components/Avatar.jsx";
import BottomSheet from "../components/BottomSheet.jsx";
import { api } from "../lib/api.js";
import { sized } from "../lib/upload.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { rand } from "../utils/format.js";

const QUICK_REPLIES = ["Yes, I'm available", "Here's how to find us", "Thank you for visiting!", "What date works for you?"];

const clock = (iso) => new Date(iso).toLocaleTimeString("en-ZA", { hour: "2-digit", minute: "2-digit" });
const dayLabel = (iso) => {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86400000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-ZA", { day: "numeric", month: "long" });
};

// A shared post inside a chat bubble. Tapping it opens the post.
function PostBubble({ post, onOpen }) {
  return (
    <button type="button" className="chat-post" onClick={onOpen}>
      <span className="chat-post-media">
        {post.media_type === "video" ? (
          <>
            <video src={post.media_url} muted playsInline preload="metadata" />
            <Play size={28} className="chat-post-play" fill="#FFFFFF" color="#FFFFFF" />
          </>
        ) : (
          <img src={sized(post.media_url, 400)} alt="" />
        )}
      </span>
      <span className="chat-post-text">
        <b>
          {post.author_name}
          {post.author_verified && <BadgeCheck size={13} fill="#2F5D46" color="#FFFFFF" style={{ marginLeft: 3, verticalAlign: -2 }} />}
        </b>
        {post.caption && <span>{post.caption}</span>}
      </span>
    </button>
  );
}

function ExperienceBubble({ exp }) {
  return (
    <div className="chat-exp">
      <span className="tag">{exp.category}</span>
      <b>{exp.title}</b>
      <span>{rand(exp.price)} per person</span>
    </div>
  );
}

export default function Chat() {
  const { userId } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { profile, role } = useAuth();
  const [chat, setChat] = useState(null);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [attachment, setAttachment] = useState(null); // { kind: "post" | "experience", id, preview }
  const [picked, setPicked] = useState(null); // message chosen with a long press (visitor chats only)
  const pressTimer = useRef(null);
  const bottomRef = useRef(null);
  const lastAt = useRef(null);

  // Load the chat, then refresh it every 4 seconds (new messages and deletions show up)
  const load = useCallback(
    async (initial = false) => {
      try {
        const data = await api(`/chats/${userId}`);
        setChat(data);
        const newest = data.messages[data.messages.length - 1];
        if (newest && newest.created_at !== lastAt.current) {
          lastAt.current = newest.created_at;
          api(`/chats/${userId}/read`, { method: "POST" }).catch(() => {});
        }
      } catch (err) {
        if (initial) setError(err.message);
      }
    },
    [userId]
  );

  useEffect(() => {
    lastAt.current = null;
    setChat(null);
    load(true);
    const timer = setInterval(() => load(false), 4000);
    return () => clearInterval(timer);
  }, [load]);

  // "Message host" from a post or experience attaches it to the first message
  useEffect(() => {
    const postId = params.get("post");
    const expId = params.get("experience");
    if (postId) {
      api(`/posts/${postId}`)
        .then((p) => setAttachment({ kind: "post", id: p.id, label: p.caption || "Their post", image: p.media_type === "image" ? p.media_url : null }))
        .catch(() => {});
    } else if (expId) {
      api(`/experiences/${expId}`)
        .then((x) => setAttachment({ kind: "experience", id: x.id, label: x.title, image: x.image_url }))
        .catch(() => {});
    }
  }, [params]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [chat?.messages.length]);

  async function send(body) {
    const message = (body ?? text).trim();
    if ((!message && !attachment) || sending) return;
    setSending(true);
    try {
      const sent = await api(`/chats/${userId}/messages`, {
        method: "POST",
        body: {
          body: message,
          post_id: attachment?.kind === "post" ? attachment.id : null,
          experience_id: attachment?.kind === "experience" ? attachment.id : null,
        },
      });
      setChat((prev) => ({ ...prev, exists: true, messages: [...prev.messages, sent] }));
      lastAt.current = sent.created_at;
      setText("");
      if (attachment) {
        setAttachment(null);
        setParams({}, { replace: true });
      }
    } catch (err) {
      toast({ title: "Not sent", detail: err.message });
    } finally {
      setSending(false);
    }
  }

  // Long press (or right click) on a message opens delete options, only in chats between visitors
  function pressStart(m) {
    if (!chat?.can_delete || m.deleted) return;
    pressTimer.current = setTimeout(() => {
      navigator.vibrate?.(20);
      setPicked(m);
    }, 450);
  }
  const pressEnd = () => clearTimeout(pressTimer.current);

  async function deleteMessage(everyone) {
    const m = picked;
    setPicked(null);
    try {
      await api(`/chats/${userId}/messages/${m.id}${everyone ? "?everyone=true" : ""}`, { method: "DELETE" });
      load(false);
    } catch (err) {
      toast({ title: "Couldn't delete", detail: err.message });
    }
  }

  async function clearChat() {
    setMenu(false);
    await api(`/chats/${userId}/clear`, { method: "POST" });
    toast({ title: "Chat cleared", detail: "Only for you. They still see the messages." });
    load(true);
  }

  async function accept() {
    await api(`/chats/${userId}/accept`, { method: "POST" });
    load(true);
  }

  async function removeChat() {
    await api(`/chats/${userId}`, { method: "DELETE" });
    navigate("/messages", { replace: true });
  }

  async function toggleBlock() {
    setMenu(false);
    if (chat.blocked_by_me) {
      await api(`/chats/${userId}/block`, { method: "DELETE" });
      toast({ title: `${chat.other.full_name} unblocked` });
    } else {
      await api(`/chats/${userId}/block`, { method: "POST" });
      toast({ title: `${chat.other.full_name} blocked`, detail: "They can't message you anymore" });
    }
    load(true);
  }

  async function sendReport() {
    try {
      await api(`/chats/${userId}/report`, { method: "POST", body: { reason } });
      toast({ title: "Report sent", detail: "Thank you. Our team will look into it." });
      setReporting(false);
      setReason("");
    } catch (err) {
      toast({ title: "Couldn't send report", detail: err.message });
    }
  }

  if (error) {
    return (
      <div className="screen">
        <div className="empty-state" style={{ paddingTop: 80 }}>
          {error}
        </div>
      </div>
    );
  }

  const other = chat?.other;
  const myLast = chat ? [...chat.messages].reverse().find((m) => m.sender_id === profile?.id) : null;
  const seen = myLast && chat.other_read_at && new Date(chat.other_read_at) >= new Date(myLast.created_at);
  const lastMessage = chat?.messages[chat.messages.length - 1];

  return (
    <div className="chat-screen">
      <header className="chat-head">
        <button type="button" className="back-btn" aria-label="Back" onClick={() => navigate("/messages")}>
          <ChevronLeft size={24} />
        </button>
        {other && (
          <>
            <Avatar name={other.full_name} url={other.avatar_url} size={38} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="mention-name" style={{ fontSize: 15 }}>
                {other.full_name}
                {other.role === "host" && other.verification_status === "verified" && (
                  <BadgeCheck size={15} fill="#2F5D46" color="#FFFFFF" aria-label="Verified host" />
                )}
              </div>
              <div className="mention-role">{[other.role === "host" ? "Host" : "Visitor", other.community].filter(Boolean).join(" · ")}</div>
            </div>
            <button type="button" className="icon-btn" aria-label="Chat options" onClick={() => setMenu(true)}>
              <Ellipsis size={22} />
            </button>
          </>
        )}
      </header>

      <main className="chat-body">
        {!chat && <div className="empty-state">Loading...</div>}
        {chat && chat.messages.length === 0 && (
          <div className="chat-empty">
            <Avatar name={other.full_name} url={other.avatar_url} size={72} />
            <b>{other.full_name}</b>
            <span>{other.role === "host" ? "Ask about their experiences, dates or directions." : "Say hello."}</span>
          </div>
        )}

        {chat?.messages.map((m, i) => {
          const mine = m.sender_id === profile?.id;
          const prev = chat.messages[i - 1];
          const newDay = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
          return (
            <div key={m.id}>
              {newDay && <div className="chat-day">{dayLabel(m.created_at)}</div>}
              <div className={`bubble-row ${mine ? "mine" : ""}`}>
                <div
                  className={`bubble ${mine ? "mine" : ""} ${m.post || m.experience ? "has-card" : ""} ${m.deleted ? "deleted" : ""}`}
                  onPointerDown={() => pressStart(m)}
                  onPointerUp={pressEnd}
                  onPointerLeave={pressEnd}
                  onContextMenu={(e) => {
                    if (!chat.can_delete || m.deleted) return;
                    e.preventDefault();
                    setPicked(m);
                  }}
                >
                  {m.deleted && <span className="bubble-text">This message was deleted</span>}
                  {m.post && <PostBubble post={m.post} onOpen={() => navigate(`/post/${m.post.id}`)} />}
                  {m.experience && <ExperienceBubble exp={m.experience} />}
                  {m.body && <span className="bubble-text">{m.body}</span>}
                  <span className="bubble-time">{clock(m.created_at)}</span>
                </div>
              </div>
            </div>
          );
        })}
        {seen && lastMessage?.sender_id === profile?.id && <div className="seen">Seen</div>}
        <div ref={bottomRef} />
      </main>

      {chat?.request_to_me && (
        <div className="request-bar">
          <div>
            <b>{other.full_name}</b> wants to message you. They won't know you've seen this unless you accept.
          </div>
          <div className="btn-grid">
            <button type="button" className="btn-light" onClick={removeChat}>
              Delete
            </button>
            <button type="button" className="btn-dark" onClick={accept}>
              Accept
            </button>
          </div>
        </div>
      )}

      {chat && !chat.request_to_me && !chat.can_send && <div className="chat-notice">{chat.blocked_by_me ? "You blocked this person." : chat.reason}</div>}

      {chat && chat.can_send && (
        <footer className="chat-foot">
          {role === "host" && chat.messages.length > 0 && !text && !attachment && (
            <div className="quick-replies">
              {QUICK_REPLIES.map((q) => (
                <button key={q} type="button" onClick={() => send(q)}>
                  {q}
                </button>
              ))}
            </div>
          )}
          {attachment && (
            <div className="attach-preview">
              {attachment.image && <img src={sized(attachment.image, 120)} alt="" />}
              <span>
                <b>{attachment.kind === "post" ? "About this post" : "About this experience"}</b>
                {attachment.label}
              </span>
              <button
                type="button"
                className="icon-btn"
                aria-label="Remove"
                onClick={() => {
                  setAttachment(null);
                  setParams({}, { replace: true });
                }}
              >
                <X size={18} />
              </button>
            </div>
          )}
          <form
            className="chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Message..." maxLength={2000} aria-label="Message" />
            <button type="submit" className="chat-send" aria-label="Send" disabled={(!text.trim() && !attachment) || sending}>
              <SendHorizontal size={20} />
            </button>
          </form>
        </footer>
      )}

      {menu && (
        <BottomSheet title={other.full_name} onClose={() => setMenu(false)}>
          <button type="button" className="menu-row" onClick={toggleBlock} style={{ borderRadius: 12 }}>
            <Ban size={20} />
            <span style={{ flex: 1, textAlign: "left" }}>{chat.blocked_by_me ? "Unblock" : "Block"}</span>
          </button>
          <button
            type="button"
            className="menu-row"
            onClick={() => {
              setMenu(false);
              setReporting(true);
            }}
            style={{ borderRadius: 12 }}
          >
            <Flag size={20} />
            <span style={{ flex: 1, textAlign: "left" }}>Report</span>
          </button>
          {chat.exists && chat.can_delete && (
            <>
              <button type="button" className="menu-row" onClick={clearChat} style={{ borderRadius: 12 }}>
                <Eraser size={20} />
                <span style={{ flex: 1, textAlign: "left" }}>Clear chat (only for you)</span>
              </button>
              <button type="button" className="menu-row danger" onClick={removeChat} style={{ borderRadius: 12 }}>
                <Trash2 size={20} />
                <span style={{ flex: 1, textAlign: "left" }}>Delete chat (only for you)</span>
              </button>
            </>
          )}
          {!chat.can_delete && (
            <div className="secure-note" style={{ padding: "4px 4px 0" }}>
              <ShieldCheck size={16} style={{ flexShrink: 0 }} />
              Chats with hosts can't be deleted or cleared. Keeping them protects both sides from scams.
            </div>
          )}
        </BottomSheet>
      )}

      {picked && (
        <BottomSheet title="Message" onClose={() => setPicked(null)}>
          <button type="button" className="menu-row" onClick={() => deleteMessage(false)} style={{ borderRadius: 12 }}>
            <Trash2 size={20} />
            <span style={{ flex: 1, textAlign: "left" }}>Delete for me</span>
          </button>
          {picked.sender_id === profile?.id && (
            <button type="button" className="menu-row danger" onClick={() => deleteMessage(true)} style={{ borderRadius: 12 }}>
              <Trash2 size={20} />
              <span style={{ flex: 1, textAlign: "left" }}>Delete for everyone</span>
            </button>
          )}
        </BottomSheet>
      )}

      {reporting && (
        <BottomSheet title={`Report ${other.full_name}`} onClose={() => setReporting(false)}>
          <div className="field">
            <label htmlFor="report-reason">What happened?</label>
            <textarea id="report-reason" rows={4} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Tell us briefly" />
          </div>
          <button type="button" className="btn-primary" onClick={sendReport} disabled={reason.trim().length < 3}>
            Send report
          </button>
        </BottomSheet>
      )}
    </div>
  );
}