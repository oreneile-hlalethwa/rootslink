import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, Play, Pause, Volume2, VolumeX, MoveHorizontal, MessageSquareText } from "lucide-react";
import { api } from "../lib/api.js";
import { sized, capped, MAX_SOUND_SECONDS } from "../lib/upload.js";
import { useAuth } from "../context/AuthContext.jsx";
import { rand } from "../utils/format.js";

const CARD_W = 150;
const BARS = [22, 26, 16, 24, 18, 26, 14, 22, 20, 24, 12, 18, 10, 20, 14, 22, 12, 16, 10, 18];

// The 4D Story: photo cards on a spinning 3D ring, the host's voice, background sound,
// and a little vibration each time a new card comes to the front. Free for everyone.
export default function StoryPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile, role } = useAuth();
  const [exp, setExp] = useState(null);
  const [error, setError] = useState("");
  const [front, setFront] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const ringRef = useRef(null);
  const rot = useRef(0); // current angle in degrees
  const drag = useRef(null); // { x, rot } while a finger is down
  const tilt = useRef(0);
  const frame = useRef(null);
  const voice = useRef(null);
  const sound = useRef(null);
  const frontRef = useRef(0);

  useEffect(() => {
    api(`/experiences/${id}`)
      .then((e) => (e.story ? setExp(e) : setError("This host hasn't made a 4D Story yet.")))
      .catch((err) => setError(err.message));
  }, [id]);

  const cards = exp?.story?.cards || [];
  const n = cards.length || 1;
  const step = 360 / n;
  const radius = Math.max(170, Math.round(CARD_W / 2 / Math.tan(Math.PI / n)) + 30);

  // Spin the ring every frame: slowly by itself, or following the finger
  const tick = useCallback(() => {
    if (!drag.current) rot.current -= 0.12;
    const ring = ringRef.current;
    if (ring) ring.style.transform = `translateZ(-${radius}px) rotateX(${-8 + tilt.current * 0.3}deg) rotateY(${rot.current + tilt.current}deg)`;
    const idx = (((Math.round(-rot.current / step) % n) + n) % n);
    if (idx !== frontRef.current) {
      frontRef.current = idx;
      setFront(idx);
      navigator.vibrate?.(12); // the "4th dimension": you feel each card arrive
    }
    frame.current = requestAnimationFrame(tick);
  }, [n, radius, step]);

  useEffect(() => {
    if (!exp) return undefined;
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [exp, tick]);

  // Tilting the phone turns the ring a little
  useEffect(() => {
    const onTilt = (e) => {
      if (typeof e.gamma === "number") tilt.current = Math.max(-20, Math.min(20, e.gamma));
    };
    window.addEventListener("deviceorientation", onTilt);
    return () => window.removeEventListener("deviceorientation", onTilt);
  }, []);

  // Stop sound when leaving the page
  useEffect(
    () => () => {
      voice.current?.pause();
      sound.current?.pause();
    },
    []
  );

  const onDown = (e) => {
    drag.current = { x: e.clientX, rot: rot.current };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (drag.current) rot.current = drag.current.rot + (e.clientX - drag.current.x) * 0.45;
  };
  const onUp = () => {
    drag.current = null;
  };

  async function togglePlay() {
    // iPhone asks permission before sharing tilt; ask on this tap
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
      DeviceOrientationEvent.requestPermission().catch(() => {});
    }
    const story = exp.story;
    if (playing) {
      voice.current?.pause();
      sound.current?.pause();
      setPlaying(false);
      return;
    }
    if (story.voice_url && !voice.current) {
      const v = new Audio(capped(story.voice_url));
      v.ontimeupdate = () => {
        setElapsed(v.currentTime);
        if (v.currentTime >= MAX_SOUND_SECONDS) v.pause();
      };
      v.onended = () => {
        sound.current?.pause();
        setPlaying(false);
      };
      voice.current = v;
    }
    if (story.sound_url && !sound.current) {
      const s = new Audio(capped(story.sound_url));
      s.loop = true;
      s.volume = story.voice_url ? 0.3 : 0.8;
      s.ontimeupdate = () => {
        if (s.currentTime >= MAX_SOUND_SECONDS) s.currentTime = 0; // loop within the first 2 minutes
      };
      sound.current = s;
    }
    [voice.current, sound.current].forEach((a) => {
      if (a) {
        a.muted = muted;
        a.play().catch(() => {});
      }
    });
    setPlaying(true);
  }

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    [voice.current, sound.current].forEach((a) => a && (a.muted = next));
  }

  if (error) {
    return (
      <div className="story-screen">
        <header className="story-head">
          <button type="button" className="story-round" aria-label="Back" onClick={() => navigate(-1)}>
            <ChevronLeft size={22} />
          </button>
        </header>
        <div className="empty-state" style={{ color: "#C9BFB4", paddingTop: 80 }}>
          {error}
        </div>
      </div>
    );
  }
  if (!exp) return <div className="story-screen"><div className="empty-state" style={{ color: "#C9BFB4", paddingTop: 120 }}>Loading story...</div></div>;

  const story = exp.story;
  const hasAudio = Boolean(story.voice_url || story.sound_url);
  const mine = profile?.id === exp.host.id;

  return (
    <div className="story-screen">
      <header className="story-head">
        <button type="button" className="story-round" aria-label="Back" onClick={() => navigate(-1)}>
          <ChevronLeft size={22} />
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="story-title">4D Story</div>
          <div className="story-sub">{exp.host.full_name} · Free for everyone</div>
        </div>
        {hasAudio && (
          <button type="button" className="story-round" aria-label={muted ? "Sound on" : "Sound off"} onClick={toggleMute}>
            {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
        )}
      </header>

      <section
        className="story-stage"
        aria-label="Spinning story cards. Drag to spin."
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <div className="story-glow" aria-hidden="true" />
        <div ref={ringRef} className="story3d-ring" style={{ width: CARD_W }}>
          {cards.map((c, i) => (
            <figure key={c.url} className={`story-card3d ${i === front ? "front" : ""}`} style={{ transform: `rotateY(${i * step}deg) translateZ(${radius}px)` }}>
              <img src={sized(c.url, 400)} alt={c.caption || `Card ${i + 1}`} draggable="false" />
              {c.caption && <figcaption>{c.caption}</figcaption>}
            </figure>
          ))}
        </div>
      </section>

      <div className="story-caption" aria-live="polite">
        <div className="story-count">
          Card {front + 1} of {cards.length}
        </div>
        <p>{cards[front]?.caption || exp.title}</p>
        <div className="story-hint">
          <MoveHorizontal size={14} />
          Swipe to spin · tilt your phone
        </div>
      </div>

      <div style={{ flex: 1 }} />

      {hasAudio && (
        <section className="story-audio" aria-label="Host voice and sound">
          <button type="button" className="story-play" aria-label={playing ? "Pause story" : "Play story"} onClick={togglePlay}>
            {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className={`story-wave ${playing ? "on" : ""}`} aria-hidden="true">
              {BARS.map((h, i) => (
                <span key={i} style={{ height: h, animationDelay: `${(i % 10) * 0.1}s` }} />
              ))}
            </div>
            <div className="story-audio-meta">
              <span>{story.voice_url ? `${exp.host.full_name.split(" ")[0]}'s voice` : story.sound_name || "Background sound"}</span>
              <span>{story.voice_url ? `${Math.floor(elapsed / 60)}:${String(Math.floor(elapsed % 60)).padStart(2, "0")}` : ""}</span>
            </div>
          </div>
        </section>
      )}

      <footer className="story-foot">
        {!mine && (
          <button type="button" className="story-ghost" onClick={() => navigate(`/messages/${exp.host.id}?experience=${exp.id}`)}>
            <MessageSquareText size={18} />
            Ask host
          </button>
        )}
        {role === "visitor" && (
          <button type="button" className="story-book" onClick={() => navigate(`/experience/${exp.id}/book`)}>
            Book · {rand(exp.price)}
          </button>
        )}
        {mine && (
          <button type="button" className="story-book" onClick={() => navigate(`/host/listings/${exp.id}/story`)}>
            Edit story
          </button>
        )}
      </footer>
    </div>
  );
}