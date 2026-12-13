import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen } from "lucide-react";
import PageHeader from "../../components/PageHeader.jsx";
import PhotoUploader from "../../components/PhotoUploader.jsx";
import { api } from "../../lib/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";

const MAX = 3000;

// The story of the host's community. It shows on every one of their experiences.
export default function CommunityHistory() {
  const navigate = useNavigate();
  const toast = useToast();
  const { profile, refreshProfile } = useAuth();
  const [story, setStory] = useState(profile?.community_story || "");
  const [photos, setPhotos] = useState(profile?.community_photos || []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const place = profile?.community || "your community";

  async function save(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await api("/me/community", { method: "PUT", body: { story, photos } });
      await refreshProfile();
      toast({ title: "Community history saved", detail: "It now shows on your experiences" });
      navigate(-1);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="screen">
      <PageHeader title="Community history" onBack={() => navigate(-1)} />
      <form className="screen-body host-body" style={{ gap: 16 }} onSubmit={save} noValidate>
        <div className="earn-note" style={{ background: "var(--green-soft)", color: "var(--green)" }}>
          <BookOpen size={18} style={{ flexShrink: 0 }} />
          <span>Tell visitors the story of {place}: how it started, the people, the traditions and what makes it special today. It shows on all your experiences.</span>
        </div>

        <div className="field">
          <label htmlFor="c-story">
            The story <span className="optional">({MAX - story.length} left)</span>
          </label>
          <textarea
            id="c-story"
            className="story-textarea"
            value={story}
            onChange={(e) => setStory(e.target.value)}
            maxLength={MAX}
            placeholder={`For example: how ${place} began, who the elders are, the songs, food and crafts people still make, and what visitors can learn here.`}
          />
          <span className="booking-detail">Need help writing it? Ask Rootsie under Help and support.</span>
        </div>

        <PhotoUploader photos={photos} onChange={setPhotos} max={6} label="Photos of the community" coverHint="" />

        {error && (
          <div className="form-message error" role="alert">
            {error}
          </div>
        )}

        <button type="submit" className="btn-primary" disabled={saving} aria-busy={saving}>
          {saving && <span className="spinner" aria-hidden="true" />}
          {saving ? "Saving..." : "Save"}
        </button>
      </form>
    </div>
  );
}