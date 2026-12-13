import { useEffect, useRef, useState } from "react";
import { Globe, RotateCw, Video } from "lucide-react";
import PhotoUploader from "../../components/PhotoUploader.jsx";
import { uploadMedia } from "../../lib/upload.js";
import { useNavigate, useParams } from "react-router-dom";
import PageHeader from "../../components/PageHeader.jsx";
import { api } from "../../lib/api.js";

const CATEGORIES = ["Food", "Crafts", "History", "Music", "Nature", "Homestay", "Language", "Tour"];
const DURATIONS = [
  { value: 30, label: "30 min" },
  { value: 60, label: "1 hour" },
  { value: 90, label: "1.5 hours" },
  { value: 120, label: "2 hours" },
  { value: 180, label: "3 hours" },
  { value: 240, label: "Half day" },
  { value: 480, label: "Full day" },
];

const EMPTY = {
  title: "",
  category: "",
  description: "",
  price: "",
  duration_minutes: 60,
  max_guests: 6,
  image_url: "",
  vr_url: "",
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  slot_times: ["09:00"],
  photos: [],
  kind: "visit",
};

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Used for both adding a new experience (/host/listings/new) and editing one (/host/listings/:id/edit)
export default function ListingForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState("draft");
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isEdit) return;
    api(`/experiences/${id}`)
      .then((exp) => {
        setForm({
          title: exp.title,
          category: exp.category,
          description: exp.description,
          price: String(exp.price),
          duration_minutes: exp.duration_minutes,
          max_guests: exp.max_guests,
          image_url: exp.image_url || "",
          vr_url: exp.vr_url || "",
          weekdays: exp.weekdays || EMPTY.weekdays,
          slot_times: exp.slot_times || EMPTY.slot_times,
          photos: exp.photos || [],
          kind: exp.kind || "visit",
        });
        setStoryCount(exp.story?.cards?.length || 0);
        setStatus(exp.status);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const [newTime, setNewTime] = useState("13:00");
  const [storyCount, setStoryCount] = useState(0);
  const [vrProgress, setVrProgress] = useState(null);
  const vrRef = useRef(null);

  async function uploadVr(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 100 * 1024 * 1024) {
      setError("360 videos can be up to 100MB.");
      return;
    }
    setError("");
    setVrProgress(0);
    try {
      const media = await uploadMedia(file, "experience", setVrProgress);
      setForm((f) => ({ ...f, vr_url: media.url }));
    } catch (err) {
      setError(err.message);
    } finally {
      setVrProgress(null);
    }
  }

  function toggleDay(d) {
    const has = form.weekdays.includes(d);
    if (has && form.weekdays.length === 1) return; // keep at least one day
    setForm({ ...form, weekdays: has ? form.weekdays.filter((x) => x !== d) : [...form.weekdays, d].sort() });
  }

  function addTime() {
    if (!newTime || form.slot_times.includes(newTime) || form.slot_times.length >= 8) return;
    setForm({ ...form, slot_times: [...form.slot_times, newTime].sort() });
  }

  function removeTime(t) {
    if (form.slot_times.length === 1) return; // keep at least one time
    setForm({ ...form, slot_times: form.slot_times.filter((x) => x !== t) });
  }

  async function save(publish) {
    setError("");
    setSaving(true);
    const body = {
      ...form,
      price: form.kind === "online" ? 0 : Number(form.price),
      duration_minutes: Number(form.duration_minutes),
      max_guests: Number(form.max_guests),
      image_url: form.image_url.trim() || null,
      vr_url: form.vr_url.trim() || null,
    };
    try {
      const saved = isEdit
        ? await api(`/experiences/${id}`, { method: "PUT", body })
        : await api("/experiences", { method: "POST", body });
      if (publish && saved.status !== "live") {
        await api(`/experiences/${saved.id}/status`, { method: "PATCH", body: { status: "live" } });
      }
      navigate("/host/listings", { replace: true });
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm("Delete this experience? This can't be undone.")) return;
    setSaving(true);
    try {
      await api(`/experiences/${id}`, { method: "DELETE" });
      navigate("/host/listings", { replace: true });
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    save(true);
  }

  if (loading) return <div className="empty-state">Loading...</div>;

  return (
    <div className="screen" style={{ background: "var(--white)" }}>
      <PageHeader title={isEdit ? "Edit experience" : "New experience"} onBack={() => navigate("/host/listings")} />

      <form className="auth" onSubmit={handleSubmit} style={{ paddingTop: 0 }}>
        <div className="form">
          <div className="kind-toggle" role="radiogroup" aria-label="Type of experience">
            <button type="button" role="radio" aria-checked={form.kind === "visit"} className={form.kind === "visit" ? "on" : ""} onClick={() => setForm((f) => ({ ...f, kind: "visit" }))}>
              <b>Visit in person</b>
              <span>Visitors book a date and come to you</span>
            </button>
            <button type="button" role="radio" aria-checked={form.kind === "online"} className={form.kind === "online" ? "on" : ""} onClick={() => setForm((f) => ({ ...f, kind: "online", price: f.price || "0" }))}>
              <b>Learn online</b>
              <span>Video lessons. You earn when Premium members watch</span>
            </button>
          </div>

          <div className="field">
            <label htmlFor="x-title">Title</label>
            <input id="x-title" type="text" placeholder="What will visitors do?" value={form.title} onChange={update("title")} minLength={3} maxLength={120} required />
          </div>

          <div className="field">
            <label htmlFor="x-cat">Category</label>
            <select id="x-cat" value={form.category} onChange={update("category")} required>
              <option value="">Select a category</option>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="x-desc">Description</label>
            <textarea id="x-desc" placeholder="Describe the experience and the story behind it" value={form.description} onChange={update("description")} maxLength={2000} />
          </div>

          {form.kind === "online" ? (
            <div className="story-card" style={{ background: "#1F1F1F" }}>
              <span className="story-card-icon">
                <Video size={20} />
              </span>
              <span style={{ flex: 1 }}>
                <b>Lessons</b>
                <span>Upload video lessons. Make the first one free so people can try it.</span>
              </span>
              {isEdit ? (
                <button type="button" className="mini-btn" onClick={() => navigate(`/host/listings/${id}/lessons`)}>
                  Manage
                </button>
              ) : (
                <span className="mention-role" style={{ maxWidth: 90, textAlign: "right" }}>
                  Save first
                </span>
              )}
            </div>
          ) : (
          <>
          <div className="field-row-3">
            <div className="field">
              <label htmlFor="x-price">Price (R)</label>
              <input id="x-price" type="number" inputMode="numeric" min={0} placeholder="0" value={form.price} onChange={update("price")} required />
            </div>
            <div className="field">
              <label htmlFor="x-dur">Duration</label>
              <select id="x-dur" value={form.duration_minutes} onChange={update("duration_minutes")}>
                {DURATIONS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="x-guests">Max guests</label>
              <input id="x-guests" type="number" inputMode="numeric" min={1} max={100} value={form.max_guests} onChange={update("max_guests")} required />
            </div>
          </div>

          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Days you're open</legend>
            <div className="day-picker">
              {DAYS.map((label, d) => (
                <button key={label} type="button" className={form.weekdays.includes(d) ? "on" : ""} aria-pressed={form.weekdays.includes(d)} onClick={() => toggleDay(d)}>
                  {label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="x-time">Start times</label>
            <div className="time-tags">
              {form.slot_times.map((t) => (
                <button key={t} type="button" className="time-tag" onClick={() => removeTime(t)} aria-label={`Remove ${t}`}>
                  {t} ×
                </button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <input id="x-time" type="time" value={newTime} onChange={(e) => setNewTime(e.target.value)} style={{ flex: 1 }} />
              <button type="button" className="btn-light" style={{ width: "auto", padding: "0 18px" }} onClick={addTime}>
                Add time
              </button>
            </div>
            <span className="field-hint">Visitors pick one of these times. Each time takes up to your max guests.</span>
          </div>
          </>
          )}

          <PhotoUploader photos={form.photos} onChange={(photos) => setForm((f) => ({ ...f, photos }))} />

          <div className="field">
            <span style={{ fontSize: 13, fontWeight: 600 }}>
              360 VR video <span className="optional">(optional, needs a 360 camera)</span>
            </span>
            {form.vr_url ? (
              <div className="file-row">
                <Globe size={18} />
                <span style={{ flex: 1 }}>360 video uploaded</span>
                <button type="button" className="mini-btn" onClick={() => setForm((f) => ({ ...f, vr_url: "" }))}>
                  Remove
                </button>
              </div>
            ) : vrProgress !== null ? (
              <div className="file-row">
                <Globe size={18} />
                <span style={{ flex: 1 }}>Uploading 360 video...</span>
                <b>{vrProgress}%</b>
              </div>
            ) : (
              <button type="button" className="btn-light" onClick={() => vrRef.current.click()}>
                <Globe size={18} />
                Upload a 360 video
              </button>
            )}
            <input ref={vrRef} type="file" accept="video/*" hidden onChange={uploadVr} />
            <span className="field-hint">Visitors get a free 30 second preview. The full tour is for Premium members.</span>
          </div>

          <div className="story-card">
            <span className="story-card-icon">
              <RotateCw size={20} />
            </span>
            <span style={{ flex: 1 }}>
              <b>4D Story</b>
              <span>{storyCount ? `${storyCount} cards saved` : "Photos and your voice on a spinning ring. Free for visitors to watch."}</span>
            </span>
            {isEdit ? (
              <button type="button" className="mini-btn" onClick={() => navigate(`/host/listings/${id}/story`)}>
                {storyCount ? "Edit" : "Build"}
              </button>
            ) : (
              <span className="mention-role" style={{ maxWidth: 90, textAlign: "right" }}>
                Save first
              </span>
            )}
          </div>
        </div>

        {error && (
          <div className="form-message error" role="alert" style={{ marginTop: 16 }}>
            {error}
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 24 }}>
          <button type="submit" className="btn-primary" disabled={saving} aria-busy={saving}>
            {saving && <span className="spinner" aria-hidden="true" />}
            {status === "live" ? "Save changes" : "Save and publish"}
          </button>
          {status !== "live" && (
            <button type="button" className="btn-outline" disabled={saving} onClick={() => save(false)}>
              Save as draft
            </button>
          )}
          {isEdit && (
            <button type="button" className="btn-danger-text" disabled={saving} onClick={handleDelete}>
              Delete experience
            </button>
          )}
        </div>
      </form>
    </div>
  );
}