import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, SendHorizontal, Image, RotateCcw } from "lucide-react";
import RootsieAvatar from "../components/RootsieAvatar.jsx";
import { api } from "../lib/api.js";
import { sized } from "../lib/upload.js";
import { useAuth } from "../context/AuthContext.jsx";
import { rand } from "../utils/format.js";

const SUGGESTIONS = {
  visitor: ["Suggest something for me", "Food experiences this weekend", "Learn a craft online", "How does Premium work?"],
  host: ["Check my listings", "How do I get more bookings?", "Write a caption for my post", "How do lesson earnings work?"],
};

const storageKey = (id) => `rootsie:${id}`;

function loadChat(id) {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey(id))) || [];
  } catch {
    return [];
  }
}

function saveChat(id, messages) {
  try {
    sessionStorage.setItem(storageKey(id), JSON.stringify(messages.slice(-30)));
  } catch {
    // private mode or full storage: the chat just won't survive a refresh
  }
}

// Turns **bold** and "- " lines into simple formatting, without inserting raw HTML
function RichReply({ text }) {
  const blocks = [];
  let list = null;
  text.split("\n").forEach((line, i) => {
    const bullet = line.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)/);
    if (bullet) {
      if (!list) {
        list = [];
        blocks.push(<ul key={`l${i}`}>{list}</ul>);
      }
      list.push(<li key={i}>{bold(bullet[1])}</li>);
    } else {
      list = null;
      if (line.trim()) blocks.push(<p key={i}>{bold(line)}</p>);
    }
  });
  return <>{blocks}</>;
}

function bold(line) {
  return line.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));
}

export default function Rootsie() {
  const navigate = useNavigate();
  const { profile, role, firstName } = useAuth();
  const who = role === "host" ? "host" : "visitor";
  const [messages, setMessages] = useState(() => (profile?.id ? loadChat(profile.id) : []));
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [mood, setMood] = useState("hello");
  const [left, setLeft] = useState(null);
  const bodyRef = useRef(null);

  useEffect(() => {
    if (profile?.id) saveChat(profile.id, messages);
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy, profile?.id]);

  async function send(raw, base = messages) {
    const content = (raw ?? text).trim();
    if (!content || busy) return;
    setText("");
    const next = [...base.filter((m) => !m.error), { role: "user", content }];
    setMessages(next);
    setBusy(true);
    setMood("thinking");

    // Send the last few turns. Claude needs the chat to start with the user.
    let history = next.slice(-12).map(({ role: r, content: c }) => ({ role: r, content: c.slice(0, 1500) }));
    while (history.length && history[0].role !== "user") history = history.slice(1);

    try {
      const res = await api("/assistant/chat", { method: "POST", body: { messages: history } });
      setMessages((list) => [...list, { role: "assistant", content: res.reply, experiences: res.experiences, buttons: res.buttons }]);
      setLeft(res.left_today);
      setMood(res.experiences?.length ? "happy" : "talking");
    } catch (err) {
      setMessages((list) => [...list, { role: "assistant", content: err.message, error: true, retry: content }]);
      setMood("idle");
    }
    setBusy(false);
  }

  function retry(m) {
    // Drop the failed question and the error, then ask again
    const i = messages.indexOf(m);
    send(m.retry, messages.slice(0, Math.max(0, i - 1)));
  }

  function startOver() {
    setMessages([]);
    setMood("hello");
  }

  const compact = messages.length > 2;

  return (
    <div className="chat-screen rootsie-screen">
      <header className="rootsie-head">
        <button type="button" className="back-btn" aria-label="Back" onClick={() => navigate(-1)}>
          <ChevronLeft size={24} />
        </button>
        <span style={{ flex: 1, minWidth: 0 }}>
          <b>Rootsie</b>
          <span>{busy ? "Thinking..." : who === "host" ? "Your hosting helper" : "Your RootsLink helper"}</span>
        </span>
        {messages.length > 0 && (
          <button type="button" className="icon-btn" aria-label="Start over" onClick={startOver}>
            <RotateCcw size={20} />
          </button>
        )}
      </header>

      <div className={`rootsie-stage-wrap ${compact ? "compact" : ""}`}>
        <RootsieAvatar mood={mood} height={compact ? 120 : 190} />
      </div>

      <main className="chat-body rootsie-body" ref={bodyRef} aria-live="polite">
        <div className="rootsie-msg bot">
          <p>
            Hi {firstName || "there"}! I'm Rootsie.{" "}
            {who === "host"
              ? "I can look at your listings, help you write better posts and explain how money works."
              : "Tell me what you're in the mood for and I'll find real experiences that are open. I can also help with anything in the app."}
          </p>
        </div>

        {messages.length === 0 && (
          <div className="rootsie-suggest">
            {SUGGESTIONS[who].map((s) => (
              <button key={s} type="button" onClick={() => send(s)}>
                {s}
              </button>
            ))}
          </div>
        )}

        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="rootsie-msg me">
              <p>{m.content}</p>
            </div>
          ) : (
            <div key={i} className="rootsie-turn">
              <div className={`rootsie-msg bot ${m.error ? "error" : ""}`}>
                <RichReply text={m.content} />
                {m.error && m.retry && (
                  <button type="button" className="mini-btn" onClick={() => retry(m)}>
                    Try again
                  </button>
                )}
              </div>
              {m.experiences?.length > 0 && (
                <div className="rootsie-cards">
                  {m.experiences.map((e) => (
                    <button key={e.id} type="button" className="rootsie-card" onClick={() => navigate(`/experience/${e.id}`)}>
                      {e.image_url ? (
                        <img src={sized(e.image_url, 300)} alt="" loading="lazy" />
                      ) : (
                        <span className="rootsie-card-noimg">
                          <Image size={22} />
                        </span>
                      )}
                      <b>{e.title}</b>
                      <span>{[e.host.community, e.host.province].filter(Boolean).join(", ") || e.host.full_name}</span>
                      <span className="price">{e.kind === "online" ? "Video lessons" : rand(e.price)}</span>
                    </button>
                  ))}
                </div>
              )}
              {m.buttons?.length > 0 && (
                <div className="rootsie-suggest">
                  {m.buttons.map((b) => (
                    <button key={b.path} type="button" className="go" onClick={() => navigate(b.path)}>
                      Open {b.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        )}

        {busy && (
          <div className="rootsie-msg bot typing" aria-label="Rootsie is typing">
            <span />
            <span />
            <span />
          </div>
        )}
      </main>

      <footer className="chat-foot">
        {left !== null && left <= 5 && <div className="rootsie-left">{left === 0 ? "That was your last message for today" : `${left} messages left today`}</div>}
        <form
          className="chat-form"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={who === "host" ? "Ask about your listings..." : "What would you like to do?"}
            maxLength={1500}
            aria-label="Message Rootsie"
            enterKeyHint="send"
          />
          <button type="submit" className="chat-send" aria-label="Send" disabled={!text.trim() || busy}>
            <SendHorizontal size={20} />
          </button>
        </form>
      </footer>
    </div>
  );
}