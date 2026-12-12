import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ImagePlus, Video, Crop, RefreshCw } from "lucide-react";
import PageHeader from "../../components/PageHeader.jsx";
import CropModal from "../../components/CropModal.jsx";
import MentionInput, { activeMentions } from "../../components/MentionInput.jsx";
import { api } from "../../lib/api.js";
import { uploadMedia } from "../../lib/upload.js";
import { useToast } from "../../context/ToastContext.jsx";

const MAX_IMAGE_MB = 10;
const MAX_VIDEO_MB = 100;

// Host shares a photo or video with a caption. Photos post as they are, or the host can crop them first.
export default function NewPost() {
  const navigate = useNavigate();
  const toast = useToast();
  const fileRef = useRef(null);
  const [original, setOriginal] = useState(null); // picked photo, before any cropping
  const [originalFile, setOriginalFile] = useState(null);
  const [cropping, setCropping] = useState(false);
  const [file, setFile] = useState(null); // what will be uploaded
  const [preview, setPreview] = useState("");
  const [type, setType] = useState("image");
  const [caption, setCaption] = useState("");
  const [mentions, setMentions] = useState([]);
  const [experiences, setExperiences] = useState([]);
  const [experienceId, setExperienceId] = useState("");
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/experiences/mine")
      .then(setExperiences)
      .catch(() => {});
  }, []);


  function pick(e) {
    const chosen = e.target.files?.[0];
    e.target.value = "";
    if (!chosen) return;
    setError("");
    const isVideo = chosen.type.startsWith("video/");
    const limit = isVideo ? MAX_VIDEO_MB : MAX_IMAGE_MB;
    if (chosen.size > limit * 1024 * 1024) {
      setError(`That file is too big. ${isVideo ? "Videos" : "Photos"} can be up to ${limit}MB.`);
      return;
    }
    if (isVideo) {
      setType("video");
      setFile(chosen);
      setPreview(URL.createObjectURL(chosen));
    } else {
      // Post the full photo by default; cropping is optional
      const url = URL.createObjectURL(chosen);
      setType("image");
      setOriginal(url);
      setOriginalFile(chosen);
      setFile(chosen);
      setPreview(url);
    }
  }

  function cropped(croppedFile) {
    setCropping(false);
    setFile(croppedFile);
    setPreview(URL.createObjectURL(croppedFile));
  }

  async function share() {
    if (!file) return;
    setError("");
    setProgress(0);
    try {
      const media = await uploadMedia(file, "post", setProgress);
      await api("/posts", {
        method: "POST",
        body: {
          caption: caption.trim(),
          media_url: media.url,
          media_type: media.type,
          experience_id: experienceId || null,
          mentions: activeMentions(caption, mentions),
        },
      });
      toast({ title: "Posted", detail: "Visitors can see it in their feed now" });
      navigate("/host/home", { replace: true });
    } catch (err) {
      setError(err.message);
      setProgress(null);
    }
  }

  const uploading = progress !== null;

  return (
    <div className="screen">
      <PageHeader title="New post" onBack={() => navigate(-1)}>
        <button type="button" className="btn-small" onClick={share} disabled={!file || uploading} style={{ background: "var(--terracotta)", color: "#FFFFFF" }}>
          {uploading ? `${progress}%` : "Share"}
        </button>
      </PageHeader>

      <main className="screen-body host-body">
        <input ref={fileRef} type="file" accept="image/*,video/*" hidden onChange={pick} />

        {!file ? (
          <button type="button" className="new-post-pick" onClick={() => fileRef.current.click()}>
            <span style={{ display: "flex", gap: 10 }}>
              <ImagePlus size={30} />
              <Video size={30} />
            </span>
            <b>Choose a photo or video</b>
            <span className="booking-detail">Show visitors your food, crafts, music or home</span>
          </button>
        ) : (
          <div className="new-post-preview">
            {type === "video" ? <video src={preview} controls playsInline /> : <img src={preview} alt="Your post" />}
            <div className="new-post-tools">
              {type === "image" && (
                <button type="button" className="mini-btn" onClick={() => setCropping(true)} disabled={uploading}>
                  <Crop size={14} />
                  Crop
                </button>
              )}
              {type === "image" && file !== originalFile && (
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => {
                    setFile(originalFile);
                    setPreview(original);
                  }}
                  disabled={uploading}
                >
                  Use full photo
                </button>
              )}
              <button type="button" className="mini-btn" onClick={() => fileRef.current.click()} disabled={uploading}>
                <RefreshCw size={14} />
                Change
              </button>
            </div>
            {uploading && (
              <div className="upload-bar" aria-label={`Uploading ${progress}%`}>
                <div style={{ width: `${progress}%` }} />
              </div>
            )}
          </div>
        )}

        <div className="field">
          <label htmlFor="caption">Caption</label>
          <MentionInput
            id="caption"
            multiline
            rows={4}
            maxLength={2200}
            value={caption}
            onChange={setCaption}
            mentions={mentions}
            onMentionsChange={setMentions}
            placeholder="Tell the story behind it. Type @ to tag someone."
            className="caption-input"
          />
        </div>

        {experiences.length > 0 && (
          <div className="field">
            <label htmlFor="exp">
              Link an experience <span className="optional">(optional)</span>
            </label>
            <select id="exp" value={experienceId} onChange={(e) => setExperienceId(e.target.value)}>
              <option value="">None</option>
              {experiences.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                  {x.status !== "live" ? " (draft)" : ""}
                </option>
              ))}
            </select>
            <div className="field-hint">Visitors get a Book button on the post when the experience is live.</div>
          </div>
        )}

        {error && (
          <div className="form-message error" role="alert">
            {error}
          </div>
        )}

        <button type="button" className="btn-primary" onClick={share} disabled={!file || uploading} aria-busy={uploading}>
          {uploading && <span className="spinner" aria-hidden="true" />}
          {uploading ? `Uploading ${progress}%...` : "Share post"}
        </button>
      </main>

      {cropping && original && (
        <CropModal src={original} title="Crop photo" onCancel={() => setCropping(false)} onDone={cropped} />
      )}
    </div>
  );
}