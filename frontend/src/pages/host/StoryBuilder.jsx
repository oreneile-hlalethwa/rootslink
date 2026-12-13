import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowUp, ArrowDown, X, ImagePlus, Mic, Square, Play, Pause, Upload, RotateCcw, Music } from "lucide-react";
import PageHeader from "../../components/PageHeader.jsx";
import { api } from "../../lib/api.js";
import { uploadMedia, sized, capped, MAX_SOUND_SECONDS } from "../../lib/upload.js";
import { useToast } from "../../context/ToastContext.jsx";

const MIN_CARDS = 4;
const MAX_CARDS = 8;
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// Plays a sound file, stopping at 2:00
function useCappedAudio() {
  const ref = useRef(null);
  const [playing, setPlaying] = useState(null);

  function toggle(url) {
    if (ref.current) {
      ref.current.pause();
      ref.current = null;
    }
    if (playing === url) {
      setPlaying(null);
      return;
    }
    const audio = new Audio(capped(url));
    audio.ontimeupdate = () => {
      if (audio.currentTime >= MAX_SOUND_SECONDS) audio.pause();
    };
    audio.onpause = () => setPlaying((p) => (p === url ? null : p));
    audio.play().catch(() => setPlaying(null));
    ref.current = audio;
    setPlaying(url);
  }

  useEffect(() => () => ref.current?.pause(), []);
  return { playing, toggle };
}

// Host builds the 4D Story: 4 to 8 photo cards with captions, their voice, and a background sound
export default function StoryBuilder() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [exp, setExp] = useState(null);
  const [cards, setCards] = useState([]);
  const [voiceUrl, setVoiceUrl] = useState(null);
  const [sound, setSound] = useState({ url: null, name: null });
  const [library, setLibrary] = useState([]);
  const [busy, setBusy] = useState("");
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Voice recording
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef(null);
  const chunks = useRef([]);
  const timer = useRef(null);

  const player = useCappedAudio();
  const photoRef = useRef(null);
  const voiceFileRef = useRef(null);
  const soundFileRef = useRef(null);

  useEffect(() => {
    api(`/experiences/${id}`)
      .then((e) => {
        setExp(e);
        if (e.story) {
          setCards(e.story.cards);
          setVoiceUrl(e.story.voice_url || null);
          setSound({ url: e.story.sound_url || null, name: e.story.sound_name || null });
        } else {
          setCards((e.photos || []).slice(0, MAX_CARDS).map((url) => ({ url, caption: "" })));
        }
      })
      .catch((err) => setError(err.message));
    api("/experiences/sounds")
      .then(setLibrary)
      .catch(() => {});
    return () => {
      clearInterval(timer.current);
      recorder.current?.stream?.getTracks().forEach((t) => t.stop());
    };
  }, [id]);

  // ---------- cards ----------
  const unusedPhotos = (exp?.photos || []).filter((p) => !cards.some((c) => c.url === p));

  function move(i, by) {
    const next = [...cards];
    const j = i + by;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    setCards(next);
  }

  const setCaption = (i, caption) => setCards(cards.map((c, k) => (k === i ? { ...c, caption } : c)));
  const removeCard = (i) => setCards(cards.filter((_, k) => k !== i));

  async function uploadPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy("photo");
    setProgress(0);
    try {
      const media = await uploadMedia(file, "experience", setProgress);
      setCards((c) => [...c, { url: media.url, caption: "" }]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
      setProgress(null);
    }
  }

  // ---------- voice ----------
  async function startRecording() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("This browser can't record. Upload a voice note file instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ["audio/webm", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported?.(t)) || "";
      const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      chunks.current = [];
      rec.ondataavailable = (ev) => ev.data.size && chunks.current.push(ev.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        clearInterval(timer.current);
        setRecording(false);
        const blob = new Blob(chunks.current, { type: rec.mimeType || "audio/webm" });
        const ext = (rec.mimeType || "").includes("mp4") ? "m4a" : "webm";
        await uploadVoice(new File([blob], `voice.${ext}`, { type: blob.type }));
      };
      rec.start();
      recorder.current = rec;
      setSeconds(0);
      setRecording(true);
      timer.current = setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= MAX_SOUND_SECONDS) rec.state === "recording" && rec.stop(); // 2 minute limit
          return s + 1;
        });
      }, 1000);
    } catch {
      setError("Microphone access was blocked. Allow it in your browser settings, or upload a file.");
    }
  }

  const stopRecording = () => recorder.current?.state === "recording" && recorder.current.stop();

  async function uploadVoice(file) {
    setBusy("voice");
    setProgress(0);
    try {
      const media = await uploadMedia(file, "audio", setProgress);
      setVoiceUrl(media.url);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
      setProgress(null);
    }
  }

  async function uploadSound(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy("sound");
    setProgress(0);
    try {
      const media = await uploadMedia(file, "audio", setProgress);
      setSound({ url: media.url, name: file.name.replace(/\.[^.]+$/, "").slice(0, 60) || "My sound" });
      toast({ title: "Sound added", detail: "If it's longer than 2:00, only the first 2 minutes play" });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
      setProgress(null);
    }
  }

  // ---------- save ----------
  async function save() {
    setError("");
    if (cards.length < MIN_CARDS) {
      setError(`Add at least ${MIN_CARDS} cards.`);
      return;
    }
    setSaving(true);
    try {
      await api(`/experiences/${id}/story`, {
        method: "PUT",
        body: { cards, voice_url: voiceUrl, sound_url: sound.url, sound_name: sound.name },
      });
      toast({ title: "4D Story saved", detail: "Visitors can watch it on your experience" });
      navigate(`/host/listings/${id}/edit`, { replace: true });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  if (!exp && !error) return <div className="empty-state" style={{ paddingTop: 80 }}>Loading...</div>;

  return (
    <div className="screen">
      <PageHeader title="Build your 4D Story" onBack={() => navigate(-1)} />

      <main className="screen-body host-body" style={{ gap: 18 }}>
        {/* 1. Cards */}
        <section aria-label="Cards">
          <div className="section-head">
            <h2>1. Your cards</h2>
            <span className="mention-role">
              {cards.length} of {MIN_CARDS} to {MAX_CARDS}
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
            {cards.map((c, i) => (
              <div key={c.url} className="story-row">
                <img src={sized(c.url, 120)} alt="" />
                <label style={{ flex: 1, minWidth: 0 }}>
                  <span className="mention-role">Card {i + 1} caption</span>
                  <input value={c.caption} maxLength={120} onChange={(e) => setCaption(i, e.target.value)} placeholder="What's in this picture?" aria-label={`Card ${i + 1} caption`} />
                </label>
                <span className="story-row-tools">
                  <button type="button" aria-label="Move up" onClick={() => move(i, -1)} disabled={i === 0}>
                    <ArrowUp size={15} />
                  </button>
                  <button type="button" aria-label="Move down" onClick={() => move(i, 1)} disabled={i === cards.length - 1}>
                    <ArrowDown size={15} />
                  </button>
                  <button type="button" aria-label="Remove card" onClick={() => removeCard(i)}>
                    <X size={15} />
                  </button>
                </span>
              </div>
            ))}
          </div>

          {cards.length < MAX_CARDS && unusedPhotos.length > 0 && (
            <>
              <div className="mention-role" style={{ margin: "10px 0 6px" }}>
                Tap one of your experience photos to add it
              </div>
              <div className="pick-strip">
                {unusedPhotos.map((p) => (
                  <button key={p} type="button" onClick={() => setCards((c) => [...c, { url: p, caption: "" }])} aria-label="Add this photo as a card">
                    <img src={sized(p, 120)} alt="" />
                  </button>
                ))}
              </div>
            </>
          )}

          {cards.length < MAX_CARDS && (
            <button type="button" className="add-dashed" style={{ marginTop: 8 }} onClick={() => photoRef.current.click()} disabled={busy === "photo"}>
              <ImagePlus size={18} />
              {busy === "photo" ? `Uploading ${progress}%...` : "Upload a new photo"}
            </button>
          )}
          <input ref={photoRef} type="file" accept="image/*" hidden onChange={uploadPhoto} />
        </section>

        {/* 2. Voice */}
        <section aria-label="Voice note" className="story-panel">
          <h2 style={{ margin: 0, fontSize: 16 }}>2. Tell the story in your voice</h2>
          {recording ? (
            <div className="rec-row">
              <button type="button" className="rec-btn stop" aria-label="Stop recording" onClick={stopRecording}>
                <Square size={18} fill="currentColor" />
              </button>
              <span style={{ flex: 1 }}>
                <b className="rec-live">Recording {clock(seconds)}</b>
                <span className="mention-role">Stops by itself at 2:00</span>
              </span>
            </div>
          ) : busy === "voice" ? (
            <div className="file-row">
              <Mic size={18} />
              <span style={{ flex: 1 }}>Saving your voice note...</span>
              <b>{progress}%</b>
            </div>
          ) : voiceUrl ? (
            <div className="file-row">
              <button type="button" className="icon-btn" aria-label={player.playing === voiceUrl ? "Pause" : "Play voice note"} onClick={() => player.toggle(voiceUrl)}>
                {player.playing === voiceUrl ? <Pause size={18} /> : <Play size={18} />}
              </button>
              <span style={{ flex: 1 }}>Voice note ready</span>
              <button type="button" className="mini-btn" onClick={startRecording}>
                <RotateCcw size={14} />
                Redo
              </button>
              <button type="button" className="mini-btn" onClick={() => setVoiceUrl(null)}>
                Remove
              </button>
            </div>
          ) : (
            <div className="rec-row">
              <button type="button" className="rec-btn" aria-label="Start recording" onClick={startRecording}>
                <Mic size={22} />
              </button>
              <span style={{ flex: 1 }}>
                <b style={{ display: "block", fontSize: 14 }}>Tap to record</b>
                <span className="mention-role">Up to 2 minutes, in any language</span>
              </span>
              <button type="button" className="mini-btn" onClick={() => voiceFileRef.current.click()}>
                <Upload size={14} />
                File
              </button>
            </div>
          )}
          <input
            ref={voiceFileRef}
            type="file"
            accept="audio/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) uploadVoice(f);
            }}
          />
        </section>

        {/* 3. Background sound */}
        <section aria-label="Background sound" className="story-panel">
          <h2 style={{ margin: 0, fontSize: 16 }}>3. Background sound</h2>
          <div className="sound-list">
            <button type="button" className={`sound-opt ${!sound.url ? "on" : ""}`} onClick={() => setSound({ url: null, name: null })}>
              No sound
            </button>
            {library.map((s) => (
              <span key={s.id} className={`sound-opt ${sound.url === s.url ? "on" : ""}`}>
                <button type="button" className="sound-pick" onClick={() => setSound({ url: s.url, name: s.name })}>
                  {s.name}
                </button>
                <button type="button" className="sound-play" aria-label={`Preview ${s.name}`} onClick={() => player.toggle(s.url)}>
                  {player.playing === s.url ? <Pause size={14} /> : <Play size={14} />}
                </button>
              </span>
            ))}
            {sound.url && !library.some((s) => s.url === sound.url) && (
              <span className="sound-opt on">
                <button type="button" className="sound-pick">
                  <Music size={14} /> {sound.name || "My sound"}
                </button>
                <button type="button" className="sound-play" aria-label="Preview my sound" onClick={() => player.toggle(sound.url)}>
                  {player.playing === sound.url ? <Pause size={14} /> : <Play size={14} />}
                </button>
              </span>
            )}
          </div>
          <button type="button" className="btn-light" onClick={() => soundFileRef.current.click()} disabled={busy === "sound"}>
            <Upload size={18} />
            {busy === "sound" ? `Uploading ${progress}%...` : "Upload my own sound"}
          </button>
          <span className="mention-role">Any length works. Only the first 2 minutes play.</span>
          <input ref={soundFileRef} type="file" accept="audio/*" hidden onChange={uploadSound} />
        </section>

        {error && (
          <div className="form-message error" role="alert">
            {error}
          </div>
        )}
      </main>

      <footer className="book-foot">
        <button type="button" className="btn-primary" onClick={save} disabled={saving || recording || Boolean(busy)} aria-busy={saving}>
          {saving && <span className="spinner" aria-hidden="true" />}
          {saving ? "Saving..." : cards.length < MIN_CARDS ? `Add ${MIN_CARDS - cards.length} more card${MIN_CARDS - cards.length === 1 ? "" : "s"}` : "Save 4D Story"}
        </button>
      </footer>
    </div>
  );
}