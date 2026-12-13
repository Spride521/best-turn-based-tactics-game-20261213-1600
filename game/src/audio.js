// Tiny WebAudio synth: every sound is generated, no audio files ship.
// A soft tide-noise bed under short pitched blips for each game verb.

let ctx = null;
let muted = false;
let tideGain = null;
let unlocked = false;

// Browsers refuse an AudioContext before a user gesture and log a warning
// for the attempt, so no sound is even attempted until the first click or
// key press unlocks audio. The tide bed starts on that first gesture.
export function unlockAudio() {
  if (unlocked) return;
  unlocked = true;
  ensureContext();
}

if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", unlockAudio, { once: true });
  window.addEventListener("keydown", unlockAudio, { once: true });
}

export function setMuted(value) {
  muted = value;
  if (tideGain) tideGain.gain.value = muted ? 0 : 0.035;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  startTideBed();
  return ctx;
}

// Filtered noise, swelling slowly, like water against the causeway.
function startTideBed() {
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.96 + white * 0.04;
    data[i] = last * 3.2;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 420;
  tideGain = ctx.createGain();
  tideGain.gain.value = muted ? 0 : 0.035;
  const swell = ctx.createOscillator();
  swell.frequency.value = 0.09;
  const swellDepth = ctx.createGain();
  swellDepth.gain.value = 0.016;
  swell.connect(swellDepth);
  swellDepth.connect(tideGain.gain);
  source.connect(filter);
  filter.connect(tideGain);
  tideGain.connect(ctx.destination);
  source.start();
  swell.start();
}

function tone(freq, duration, type, volume, slideTo) {
  if (muted || !unlocked) return;
  const audio = ensureContext();
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  const now = audio.currentTime;
  osc.type = type || "sine";
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  gain.gain.setValueAtTime(volume || 0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const sfx = {
  select() { tone(660, 0.09, "sine", 0.07, 880); },
  move() { tone(320, 0.16, "triangle", 0.06, 210); },
  shoot() { tone(920, 0.18, "square", 0.045, 240); },
  melee() { tone(180, 0.14, "triangle", 0.14, 90); },
  hit() { tone(140, 0.2, "sawtooth", 0.1, 70); },
  miss() { tone(520, 0.22, "sine", 0.06, 300); },
  heal() { tone(523, 0.3, "sine", 0.09, 784); },
  net() { tone(440, 0.25, "triangle", 0.09, 220); },
  flare() { tone(1180, 0.3, "sine", 0.08, 1560); },
  pull() { tone(240, 0.28, "triangle", 0.1, 480); },
  toll() { tone(196, 0.9, "sine", 0.18, 185); tone(294, 0.7, "sine", 0.08, 277); },
  death() { tone(300, 0.5, "triangle", 0.11, 60); },
  turn() { tone(494, 0.12, "sine", 0.06, 659); },
  victory() {
    tone(523, 0.22, "triangle", 0.11);
    setTimeout(() => tone(659, 0.22, "triangle", 0.11), 150);
    setTimeout(() => tone(784, 0.4, "triangle", 0.12), 300);
  },
  defeat() {
    tone(392, 0.3, "triangle", 0.1);
    setTimeout(() => tone(311, 0.3, "triangle", 0.1), 200);
    setTimeout(() => tone(233, 0.55, "triangle", 0.11), 400);
  },
};
