import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowUp, ArrowDown, Trash2, Video, Lock, Wallet } from "lucide-react";
import PageHeader from "../../components/PageHeader.jsx";
import { api } from "../../lib/api.js";
import { uploadMedia } from "../../lib/upload.js";
import { useToast } from "../../context/ToastContext.jsx";

const MAX_MB = 100;
const minutes = (s) => (s >= 60 ? `${Math.round(s / 60)} min` : `${s} sec`);

// Reads a video's length in the browser before uploading
function videoLength(file) {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      URL.revokeObjectURL(v.src);
      resolve(Math.round(v.duration) || 0);
    };
    v.onerror = () => resolve(0);
    v.src = URL.createObjectURL(file);
  });
}

// Host adds and orders the video lessons of a Learn online experience
export default function LessonsManager() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const fileRef = useRef(null);
  const [exp, setExp] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [video, setVideo] = useState(null); // { url, duration }
  const [progress, setProgress] = useState(null);
  const [title, setTitle] = useState("");
  const [needs, setNeeds] = useState("");
  const [free, setFree] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api(`/experiences/${id}`).then(setExp).catch((e) => setError(e.message));
    api(`/experiences/${id}/lessons`)
      .then((list) => {
        setLessons(list);
        setFree(list.length === 0); // first lesson free by default
      })
      .catch(() => {});
  }, [id]);

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`Lesson videos can be up to ${MAX_MB}MB.`);
      return;
    }
    setError("");
    const duration = await videoLength(file);
    setProgress(0);
    try {
      const media = await uploadMedia(file, "experience", setProgress);
      setVideo({ url: media.url, duration });
      if (!title) setTitle(file.name.replace(/\.[^.]+$/, "").slice(0, 120));
    } catch (err) {
      setError(err.message);
    } finally {
      setProgress(null);
    }
  }

  async function add() {
    if (!video || title.trim().length < 3) {
      setError("Upload a video and give it a title.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const lesson = await api(`/experiences/${id}/lessons`, {
        method: "POST",
        body: { title: title.trim(), needs: needs.trim(), video_url: video.url, duration_seconds: video.duration, is_free: free },
      });
      setLessons((l) => [...l, lesson]);
      setVideo(null);
      setTitle("");
      setNeeds("");
      setFree(false);
      toast({ title: "Lesson published", detail: lesson.title });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function move(lesson, by) {
    setLessons(await api(`/lessons/${lesson.id}/move?by=${by}`, { method: "POST" }));
  }

  async function remove(lesson) {
    await api(`/lessons/${lesson.id}`, { method: "DELETE" });
    setLessons((l) => l.filter((x) => x.id !== lesson.id));
  }

  return (
    <div className="screen">
      <PageHeader title="Lessons" onBack={() => navigate(-1)} />
      <main className="screen-body host-body" style={{ gap: 16 }}>
        {exp && <div className="mention-role">{exp.title}</div>}

        <section aria-label="Your lessons" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {lessons.length === 0 && <div className="empty-state" style={{ padding: "12px 0" }}>No lessons yet. Upload your first one below.</div>}
          {lessons.map((l, i) => (
            <div key={l.id} className="story-row">
              <span className="lesson-num">{i + 1}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <b style={{ display: "block", fontSize: 14 }}>{l.title}</b>
                <span className="mention-role">
                  {minutes(l.duration_seconds)} · {l.is_free ? "Free" : "Premium"}
                </span>
              </span>
              <span className="story-row-tools">
                <button type="button" aria-label="Move up" onClick={() => move(l, -1)} disabled={i === 0}>
                  <ArrowUp size={15} />
                </button>
                <button type="button" aria-label="Move down" onClick={() => move(l, 1)} disabled={i === lessons.length - 1}>
                  <ArrowDown size={15} />
                </button>
                <button type="button" aria-label="Delete lesson" onClick={() => remove(l)}>
                  <Trash2 size={15} />
                </button>
              </span>
            </div>
          ))}
        </section>

        <section className="story-panel" aria-label="Add a lesson">
          <h2 style={{ margin: 0, fontSize: 16 }}>Add a lesson</h2>
          {video ? (
            <div className="file-row">
              <Video size={18} />
              <span style={{ flex: 1 }}>Video uploaded · {minutes(video.duration)}</span>
              <button type="button" className="mini-btn" onClick={() => setVideo(null)}>
                Change
              </button>
            </div>
          ) : progress !== null ? (
            <div className="file-row">
              <Video size={18} />
              <span style={{ flex: 1 }}>Uploading video...</span>
              <b>{progress}%</b>
            </div>
          ) : (
            <button type="button" className="btn-light" onClick={() => fileRef.current.click()}>
              <Video size={18} />
              Upload a lesson video
            </button>
          )}
          <input ref={fileRef} type="file" accept="video/*" hidden onChange={pick} />

          <div className="field">
            <label htmlFor="l-title">Lesson title</label>
            <input id="l-title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="What will they learn?" />
          </div>
          <div className="field">
            <label htmlFor="l-needs">
              What learners need <span className="optional">(optional)</span>
            </label>
            <input id="l-needs" value={needs} maxLength={300} onChange={(e) => setNeeds(e.target.value)} placeholder="Materials or ingredients" />
          </div>
          <label className="switch-row">
            <span style={{ flex: 1 }}>
              <b style={{ display: "block", fontSize: 14 }}>Make this lesson free</b>
              <span className="mention-role">A free first lesson brings more learners</span>
            </span>
            <input type="checkbox" className="switch" checked={free} onChange={(e) => setFree(e.target.checked)} />
          </label>

          {error && (
            <div className="form-message error" role="alert">
              {error}
            </div>
          )}

          <button type="button" className="btn-primary" onClick={add} disabled={saving || !video} aria-busy={saving}>
            {saving && <span className="spinner" aria-hidden="true" />}
            {saving ? "Publishing..." : "Publish lesson"}
          </button>
        </section>

        <section className="earn-note">
          <Wallet size={20} style={{ flexShrink: 0 }} />
          <span>
            <b>How you earn:</b> 40% of all Premium money each month is shared between hosts, by how long their Premium lessons are watched. See it in your Money hub.
          </span>
        </section>
        <div className="mention-role" style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <Lock size={13} /> Premium lessons are hidden from people without Premium.
        </div>
      </main>
    </div>
  );
}