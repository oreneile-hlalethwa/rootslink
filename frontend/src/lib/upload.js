import { api } from "./api.js";

// Uploads a photo or video straight to Cloudinary.
// The backend signs the upload first, so the Cloudinary secret never reaches the browser.
// kind: "post" or "avatar". onProgress gets 0 to 100.
export async function uploadMedia(file, kind, onProgress) {
  const sign = await api("/uploads/sign", { method: "POST", body: { kind } });

  const form = new FormData();
  form.append("file", file);
  form.append("api_key", sign.api_key);
  form.append("timestamp", String(sign.timestamp));
  form.append("folder", sign.folder);
  form.append("signature", sign.signature);

  // XMLHttpRequest (not fetch) so we can show an upload progress bar
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `https://api.cloudinary.com/v1_1/${sign.cloud_name}/auto/upload`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      let data = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        // not JSON
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({ url: data.secure_url, type: data.resource_type === "video" ? "video" : "image" });
      } else {
        reject(new Error(data.error?.message || "Upload failed. Please try again."));
      }
    };
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection."));
    xhr.send(form);
  });
}

// Smaller, faster images: ask Cloudinary for a resized copy. Works only on our Cloudinary links.
export function sized(url, width) {
  if (!url || !url.includes("/upload/")) return url;
  return url.replace("/upload/", `/upload/c_limit,w_${width},q_auto,f_auto/`);
}

// Sounds and voice notes play 2 minutes at most. Cloudinary cuts the copy it sends (du_120);
// the original file is never changed. Players also stop at 2:00 in case a link isn't from Cloudinary.
export const MAX_SOUND_SECONDS = 120;

export function capped(url) {
  if (!url || !url.includes("/upload/") || url.includes("/upload/du_")) return url;
  return url.replace("/upload/", `/upload/du_${MAX_SOUND_SECONDS}/`);
}