import { useRef, useState } from "react";
import { ImagePlus, X, Star } from "lucide-react";
import { uploadMedia, sized } from "../lib/upload.js";

const MAX_MB = 10;

// Up to 10 photos for an experience (or `max` for other uses). The first one is the cover; tap the star to make another the cover.
export default function PhotoUploader({ photos, onChange, max = 10, label = "Photos", coverHint = "first is the cover" }) {
  const MAX_PHOTOS = max;
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState([]); // [{ id, name, progress }]
  const [error, setError] = useState("");

  async function pick(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    setError("");
    const room = MAX_PHOTOS - photos.length - uploading.length;
    if (files.length > room) setError(`You can add ${room} more photo${room === 1 ? "" : "s"}. The rest were skipped.`);

    let current = photos;
    for (const file of files.slice(0, Math.max(0, room))) {
      if (!file.type.startsWith("image/")) continue;
      if (file.size > MAX_MB * 1024 * 1024) {
        setError(`${file.name} is bigger than ${MAX_MB}MB, so it was skipped.`);
        continue;
      }
      const id = `${file.name}-${Date.now()}`;
      setUploading((u) => [...u, { id, name: file.name, progress: 0 }]);
      try {
        const media = await uploadMedia(file, "experience", (p) => setUploading((u) => u.map((x) => (x.id === id ? { ...x, progress: p } : x))));
        current = [...current, media.url];
        onChange(current);
      } catch (err) {
        setError(err.message);
      } finally {
        setUploading((u) => u.filter((x) => x.id !== id));
      }
    }
  }

  const remove = (url) => onChange(photos.filter((p) => p !== url));
  const makeCover = (url) => onChange([url, ...photos.filter((p) => p !== url)]);

  return (
    <div className="field">
      <span style={{ fontSize: 13, fontWeight: 600 }}>
        {label} <span className="optional">({photos.length} of {MAX_PHOTOS}{coverHint ? `, ${coverHint}` : ""})</span>
      </span>
      <div className="photo-grid">
        {photos.map((url, i) => (
          <div key={url} className="photo-tile">
            <img src={sized(url, 240)} alt={`Photo ${i + 1}`} />
            {i === 0 ? (
              <span className="photo-cover">Cover</span>
            ) : (
              <button type="button" className="photo-star" aria-label="Make this the cover" onClick={() => makeCover(url)}>
                <Star size={14} />
              </button>
            )}
            <button type="button" className="photo-remove" aria-label="Remove photo" onClick={() => remove(url)}>
              <X size={14} />
            </button>
          </div>
        ))}
        {uploading.map((u) => (
          <div key={u.id} className="photo-tile uploading" aria-label={`Uploading ${u.name}`}>
            <span>{u.progress}%</span>
          </div>
        ))}
        {photos.length + uploading.length < MAX_PHOTOS && (
          <button type="button" className="photo-add" onClick={() => fileRef.current.click()} aria-label="Add photos">
            <ImagePlus size={22} />
            <span>Add</span>
          </button>
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={pick} />
      {error && <span className="field-hint" style={{ color: "#C0392B" }}>{error}</span>}
    </div>
  );
}