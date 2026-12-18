// audio.js — every sound is synthesised with WebAudio: card snaps,
// current-chimes that climb with the chain, clash thuds and fanfares.
// No audio files, nothing to load.

let ctx = null;
let muted = false;

// ensureAudio() -> lazily create the context on the first user gesture.
export function ensureAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// setMuted(value) / isMuted() -> the M key and the speaker button.
export function setMuted(value) { muted = !!value; }
export function isMuted() { return muted; }

// tone(freq, dur, type, gain, slideTo) -> one enveloped oscillator note.
export function tone(freq, dur = 0.15, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensureAudio()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// noiseBurst(dur, gain, lowpass) -> filtered noise for snaps and thuds.
export function noiseBurst(dur = 0.08, gain = 0.1, lowpass = 2400, delay = 0) {
  if (muted || !ensureAudio()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t0);
}

const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];

// sfx(name, arg) -> the game's sound vocabulary.
export function sfx(name, arg = 0) {
  if (muted) return;
  switch (name) {
    case 'deal': noiseBurst(0.06, 0.05, 3200); tone(340, 0.06, 'triangle', 0.04, 520); break;
    case 'select': tone(660, 0.07, 'triangle', 0.06, 880); break;
    case 'play': noiseBurst(0.09, 0.12, 1800); tone(196, 0.14, 'triangle', 0.1, 147); break;
    case 'chain': {
      const rung = PENTA[Math.min(PENTA.length - 1, Math.max(0, arg))];
      tone(rung, 0.22, 'sine', 0.12);
      tone(rung * 2, 0.18, 'sine', 0.05);
      break;
    }
    case 'spell': tone(880, 0.28, 'sine', 0.09, 1560); noiseBurst(0.18, 0.04, 5200); break;
    case 'clash': noiseBurst(0.14, 0.16, 900); tone(120, 0.16, 'square', 0.07, 60); break;
    case 'heroHit': noiseBurst(0.2, 0.18, 700); tone(90, 0.3, 'sawtooth', 0.09, 45); break;
    case 'heal': tone(523.25, 0.2, 'sine', 0.08); tone(783.99, 0.26, 'sine', 0.08, null, 0.09); break;
    case 'freeze': tone(1560, 0.3, 'sine', 0.07, 620); noiseBurst(0.12, 0.05, 6000); break;
    case 'death': tone(320, 0.34, 'triangle', 0.1, 70); noiseBurst(0.2, 0.08, 600); break;
    case 'turn': tone(440, 0.1, 'triangle', 0.06); tone(587.33, 0.14, 'triangle', 0.06, null, 0.08); break;
    case 'error': tone(160, 0.14, 'square', 0.05, 120); break;
    case 'win':
      [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
        tone(f, 0.42, 'triangle', 0.11, null, i * 0.13);
        tone(f / 2, 0.42, 'sine', 0.06, null, i * 0.13);
      });
      break;
    case 'loss':
      [392, 349.23, 311.13, 261.63].forEach((f, i) => {
        tone(f, 0.5, 'triangle', 0.1, null, i * 0.2);
      });
      break;
    default: break;
  }
}
