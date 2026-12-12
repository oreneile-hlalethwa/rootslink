import { sized } from "../lib/upload.js";
import { initials, avatarColour } from "../utils/format.js";

// Profile picture, or coloured initials when there isn't one
export default function Avatar({ name = "", url, size = 40, className = "" }) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.38) };
  if (url) {
    return <img className={`avatar avatar-img ${className}`} src={sized(url, size * 2)} alt={name} style={style} />;
  }
  return (
    <div className={`avatar ${className}`} style={{ ...style, background: avatarColour(name) }} aria-label={name}>
      {initials(name) || "?"}
    </div>
  );
}