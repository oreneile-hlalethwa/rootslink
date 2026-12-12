import { useRef, useState } from "react";
import { Camera } from "lucide-react";
import Avatar from "./Avatar.jsx";
import CropModal from "./CropModal.jsx";
import { api } from "../lib/api.js";
import { uploadMedia } from "../lib/upload.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";

// Big profile picture with a camera button: pick a photo, crop it to a circle, upload, save.
export default function AvatarPicker() {
  const { profile, fullName, refreshProfile } = useAuth();
  const toast = useToast();
  const fileRef = useRef(null);
  const [src, setSrc] = useState(null);
  const [progress, setProgress] = useState(null);

  function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Choose a photo", detail: "Profile pictures must be an image" });
      return;
    }
    setSrc(URL.createObjectURL(file));
  }

  async function save(file) {
    setSrc(null);
    setProgress(0);
    try {
      const media = await uploadMedia(file, "avatar", setProgress);
      await api("/me", { method: "PUT", body: { avatar_url: media.url } });
      await refreshProfile();
      toast({ title: "Profile picture updated" });
    } catch (err) {
      toast({ title: "Couldn't update your picture", detail: err.message });
    } finally {
      setProgress(null);
    }
  }

  return (
    <>
      <button type="button" className="avatar-picker" onClick={() => fileRef.current.click()} aria-label="Change profile picture" disabled={progress !== null}>
        <Avatar name={fullName} url={profile?.avatar_url} size={84} className="avatar-xl" />
        <span className="avatar-cam">
          <Camera size={16} />
        </span>
        {progress !== null && <span className="avatar-progress">{progress}%</span>}
      </button>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={pick} />
      {src && <CropModal src={src} aspect={1} round title="Profile picture" onCancel={() => setSrc(null)} onDone={save} />}
    </>
  );
}