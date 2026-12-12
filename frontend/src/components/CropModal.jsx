import { useCallback, useState } from "react";
import Cropper from "react-easy-crop";
import { X, ZoomIn } from "lucide-react";

// Cuts the chosen area out of the picture and returns it as a JPEG file
async function cropToFile(src, area, maxSide = 1440) {
  const image = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
  const scale = Math.min(1, maxSide / Math.max(area.width, area.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(area.width * scale);
  canvas.height = Math.round(area.height * scale);
  canvas.getContext("2d").drawImage(image, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}

// Full-screen cropper. aspect 4/5 for posts, 1 for profile pictures (shown as a circle).
export default function CropModal({ src, aspect = 4 / 5, round = false, title = "Crop photo", onCancel, onDone }) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState(null);
  const [saving, setSaving] = useState(false);

  const onCropComplete = useCallback((_, pixels) => setArea(pixels), []);

  async function done() {
    if (!area) return;
    setSaving(true);
    onDone(await cropToFile(src, area, round ? 800 : 1440));
  }

  return (
    <div className="crop-modal" role="dialog" aria-label={title}>
      <header className="crop-head">
        <button type="button" className="icon-btn" aria-label="Cancel" onClick={onCancel}>
          <X size={24} />
        </button>
        <span>{title}</span>
        <button type="button" className="crop-done" onClick={done} disabled={saving || !area}>
          {saving ? "..." : "Done"}
        </button>
      </header>
      <div className="crop-area">
        <Cropper
          image={src}
          crop={crop}
          zoom={zoom}
          aspect={aspect}
          cropShape={round ? "round" : "rect"}
          showGrid={!round}
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onCropComplete={onCropComplete}
        />
      </div>
      <div className="crop-zoom">
        <ZoomIn size={18} />
        <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Zoom" />
      </div>
      <div className="crop-hint">Drag to move, pinch or slide to zoom</div>
    </div>
  );
}