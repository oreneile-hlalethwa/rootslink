import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, SendHorizontal, Image, RotateCcw, Mic, Volume2, VolumeX } from "lucide-react";
import RootsieAvatar from "../components/RootsieAvatar.jsx";
import { api } from "../lib/api.js";
import { sized } from "../lib/upload.js";
import { useAuth } from "../context/AuthContext.jsx";
import { rand } from "../utils/format.js";
import { canListen, canSpeak, listen, primeSpeech, speak, stopSpeaking } from "../lib/voice.js";

const SUGGESTIONS = {
  visitor: ["Suggest something for me", "Food experiences this weekend", "Learn a craft online", "How does Premium work?"],
  host: ["Check my listings", "How do I get more bookings?", "Write a caption for my post", "How do lesson earnings work?"],
};

const storageKey = (id) => `rootsie:${id}`;

function loadVoicePref() {
  try {
    return localStorage.getItem("rootsie:voice") === "on";
  } catch {
    return false;
  }
}

function saveVoicePref(on) {
  try {
    localStorage.setItem("rootsie:voice", on ? "on" : "off");
  } catch {
    // storage blocked: the choice lasts until the page closes
  }
}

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
  const [voiceOn, setVoiceOn] = useState(loadVoicePref);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(null); // index of the message being read out
  const bodyRef = useRef(null);
  const stopListening = useRef(null);
  const micAvailable = canListen();
  const voiceAvailable = canSpeak();

  // Stop talking and listening when leaving the screen
  useEffect(
    () => () => {
      stopSpeaking();
      stopListening.current?.();
    },
    []
  );

  function say(textToSay, index) {
    if (!voiceAvailable) return;
    speak(textToSay, {
      onStart: () => setSpeaking(index),
      onEnd: () => setSpeaking((s) => (s === index ? null : s)),
    });
  }

  function hush() {
    stopSpeaking();
    setSpeaking(null);
  }

  function toggleVoice() {
    primeSpeech();
    const next = !voiceOn;
    setVoiceOn(next);
    saveVoicePref(next);
    if (!next) hush();
  }

  function toggleMic() {
    if (listening) {
      stopListening.current?.();
      return;
    }
    primeSpeech();
    hush();
    setText("");
    setListening(true);
    setMood("listening");
    stopListening.current = listen({
      onText: (words) => setText(words),
      onDone: (words) => {
        setListening(false);
        stopListening.current = null;
        if (words) send(words, undefined, true);
        else {
          setText("");
          setMood("idle");
        }
      },
      onError: (message) => {
        setListening(false);
        stopListening.current = null;
        setMood("idle");
        setMessages((list) => [...list, { role: "assistant", content: message, error: true }]);
      },
    });
  }

  useEffect(() => {
    if (profile?.id) saveChat(profile.id, messages);
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy, profile?.id]);

  async function send(raw, base = messages, spoken = false) {
    const content = (raw ?? text).trim();
    if (!content || busy) return;
    primeSpeech();
    hush();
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
      const index = next.length; // the answer goes right after the question
      setMessages([...next, { role: "assistant", content: res.reply, experiences: res.experiences, buttons: res.buttons }]);
      setLeft(res.left_today);
      setMood(res.experiences?.length ? "happy" : "talking");
      // Answer out loud when the question was spoken, or when the voice is switched on
      if (spoken || voiceOn) say(res.reply, index);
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
    hush();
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
          <span>{listening ? "Listening..." : busy ? "Thinking..." : speaking !== null ? "Talking..." : who === "host" ? "Your hosting helper" : "Your RootsLink helper"}</span>
        </span>
        {voiceAvailable && (
          <button
            type="button"
            className={`icon-btn ${voiceOn ? "voice-on" : ""}`}
            aria-label={voiceOn ? "Rootsie's voice is on. Tap to mute" : "Rootsie's voice is off. Tap to hear answers"}
            aria-pressed={voiceOn}
            onClick={toggleVoice}
          >
            {voiceOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
        )}
        {messages.length > 0 && (
          <button type="button" className="icon-btn" aria-label="Start over" onClick={startOver}>
            <RotateCcw size={20} />
          </button>
        )}
      </header>

      <div className={`rootsie-stage-wrap ${compact ? "compact" : ""}`}>
        <RootsieAvatar mood={mood} height={compact ? 120 : 190} speaking={speaking !== null} />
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
                {voiceAvailable && !m.error && (
                  <button
                    type="button"
                    className={`replay-btn ${speaking === i ? "on" : ""}`}
                    aria-label={speaking === i ? "Stop" : "Hear this"}
                    onClick={() => {
                      primeSpeech();
                      if (speaking === i) hush();
                      else say(m.content, i);
                    }}
                  >
                    {speaking === i ? <VolumeX size={15} /> : <Volume2 size={15} />}
                  </button>
                )}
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
          {micAvailable && (
            <button
              type="button"
              className={`mic-btn ${listening ? "on" : ""}`}
              aria-label={listening ? "Stop listening" : "Talk to Rootsie"}
              aria-pressed={listening}
              disabled={busy}
              onClick={toggleMic}
            >
              <Mic size={20} />
            </button>
          )}
          <input
            value={text}
            onChange={(e) => {
              if (speaking !== null) hush();
              setText(e.target.value);
            }}
            readOnly={listening}
            placeholder={listening ? "Listening..." : who === "host" ? "Ask about your listings..." : "What would you like to do?"}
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