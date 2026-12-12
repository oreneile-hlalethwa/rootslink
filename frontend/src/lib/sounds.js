// Payment sounds made in the browser (no audio files). Phones only allow sound after a tap,
// so call unlockAudio() inside a button click before you need playSuccess() later.

let ctx = null;

export function unlockAudio() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === "suspended") ctx.resume();
  } catch {
    // Sound isn't available; the screen still shows the result
  }
}

function tone(freq, start, length, { type = "sine", volume = 0.25 } = {}) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t = ctx.currentTime + start;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

// Bright two-note chime and a short buzz
export function playSuccess() {
  unlockAudio();
  navigator.vibrate?.([30, 40, 30]);
  if (!ctx) return;
  tone(1318.5, 0, 0.35); // E6
  tone(1760, 0.09, 0.6); // A6
  tone(2637, 0.09, 0.45, { volume: 0.06 }); // sparkle on top
}

// Low double buzz
export function playDecline() {
  unlockAudio();
  navigator.vibrate?.([120, 80, 120]);
  if (!ctx) return;
  tone(220, 0, 0.18, { type: "triangle", volume: 0.3 });
  tone(174.6, 0.22, 0.3, { type: "triangle", volume: 0.3 });
}