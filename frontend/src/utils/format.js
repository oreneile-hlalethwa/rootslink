// Small helpers for showing prices and durations the same way everywhere

export const rand = (amount) => "R" + Number(amount || 0).toLocaleString("en-ZA");

export function duration(minutes) {
  if (!minutes) return "";
  if (minutes < 60) return `${minutes} min`;
  const hours = minutes / 60;
  if (minutes >= 480) return "Full day";
  return Number.isInteger(hours) ? `${hours} hour${hours === 1 ? "" : "s"}` : `${hours.toFixed(1)} hours`;
}

export const initials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

// Same name always gets the same colour
const AVATAR_COLOURS = ["#2F5D46", "#7A4B2A", "#B04E26", "#5B6B3A", "#8C5A2B"];
export function avatarColour(name = "") {
  let sum = 0;
  for (const ch of name) sum += ch.charCodeAt(0);
  return AVATAR_COLOURS[sum % AVATAR_COLOURS.length];
}

// Money is stored in cents. money(25000) -> "R250.00", money(-25000, { sign: true }) -> "-R250.00"
export function money(cents = 0, { sign = false } = {}) {
  const abs = Math.abs(Math.round(cents));
  const rands = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " "); // 12500 -> "12 500"
  const text = `R${rands}.${String(abs % 100).padStart(2, "0")}`;
  if (!sign) return (cents < 0 ? "-" : "") + text;
  return (cents < 0 ? "-" : "+") + text;
}

export const shortDate = (iso) =>
  new Date(iso).toLocaleDateString("en-ZA", { day: "numeric", month: "short" });

export const dateTime = (iso) =>
  new Date(iso).toLocaleString("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// "now", "5m", "3h", "2d", then a date
export function timeAgo(iso) {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d`;
  return shortDate(iso);
}