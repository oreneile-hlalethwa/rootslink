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