// Rootsie's ears and voice, using what the phone's browser already has (free, no keys).

const Recognition = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

export const canListen = () => Boolean(Recognition);
export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

// Listen once. Calls onText with the words so far, then onDone with the final words.
// Returns a function that stops listening.
export function listen({ onText, onDone, onError, lang = "en-ZA" }) {
  const rec = new Recognition();
  rec.lang = lang;
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 1;
  let finalText = "";
  let failed = false;

  rec.onresult = (e) => {
    let text = "";
    for (let i = 0; i < e.results.length; i += 1) text += e.results[i][0].transcript;
    if (e.results[e.results.length - 1].isFinal) finalText = text;
    onText?.(text);
  };
  rec.onerror = (e) => {
    failed = true;
    const blocked = e.error === "not-allowed" || e.error === "service-not-allowed";
    if (e.error === "no-speech" || e.error === "aborted") onDone?.("");
    else onError?.(blocked ? "Rootsie can't hear you. Allow the microphone for this site in your browser settings." : "Rootsie couldn't hear that. Try again.");
  };
  rec.onend = () => {
    if (!failed) onDone?.(finalText.trim());
  };
  rec.start();
  return () => {
    try {
      rec.stop();
    } catch {
      // already stopped
    }
  };
}

// ---------- speaking ----------

let chosen = null;

function pickVoice() {
  if (chosen) return chosen;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const english = voices.filter((v) => v.lang?.toLowerCase().startsWith("en"));
  const byLang = (code) => english.filter((v) => v.lang?.toLowerCase().replace("_", "-") === code);
  // Lighter, friendlier voices sound cuter with a higher pitch
  const friendly = /female|samantha|karen|tessa|moira|serena|zira|aria|jenny|libby|sonia|google uk english female|google us english/i;
  const pool = [...byLang("en-za"), ...byLang("en-gb"), ...byLang("en-us"), ...english];
  chosen = pool.find((v) => friendly.test(v.name)) || pool[0] || voices[0];
  return chosen;
}

if (canSpeak()) {
  window.speechSynthesis.onvoiceschanged = () => {
    chosen = null;
    pickVoice();
  };
}

// Text for the ear: no stars, bullets or links
function clean(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/^\s*(?:[-*•]|\d+\.)\s+/gm, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\bR ?(\d[\d ]*(?:[.,]\d+)?)/g, (_, n) => `${n.trim()} rand${n.endsWith(" ") ? " " : ""}`) // "R250" is read as "250 rand"
    .replace(/\s+/g, " ")
    .trim();
}

// Long text is split into sentences, because some phones stop talking after about 15 seconds
function chunks(text) {
  const parts = text.match(/[^.!?]+[.!?]*/g) || [text];
  const out = [];
  let buf = "";
  for (const p of parts) {
    if ((buf + p).length > 180 && buf) {
      out.push(buf.trim());
      buf = "";
    }
    buf += p;
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

let session = 0;

// Speaks text in Rootsie's voice. onStart and onEnd tell the 3D mouth when to move.
export function speak(text, { onStart, onEnd } = {}) {
  if (!canSpeak()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const id = ++session;
  const pieces = chunks(clean(text));
  if (!pieces.length) return;
  const voice = pickVoice();

  pieces.forEach((piece, i) => {
    const u = new SpeechSynthesisUtterance(piece);
    if (voice) u.voice = voice;
    u.lang = voice?.lang || "en-ZA";
    u.pitch = 1.75; // small and cute
    u.rate = 1.08; // a little bouncy
    u.volume = 1;
    if (i === 0) u.onstart = () => id === session && onStart?.();
    if (i === pieces.length - 1) {
      u.onend = () => id === session && onEnd?.();
      u.onerror = () => id === session && onEnd?.();
    }
    synth.speak(u);
  });
}

export function stopSpeaking() {
  session += 1;
  if (canSpeak()) window.speechSynthesis.cancel();
}

// iPhones only let a page talk after a tap. Call this inside a tap handler before the first answer arrives.
let primed = false;
export function primeSpeech() {
  if (primed || !canSpeak()) return;
  primed = true;
  const u = new SpeechSynthesisUtterance(" ");
  u.volume = 0;
  window.speechSynthesis.speak(u);
}