// All sound is synthesized with WebAudio: no audio files, no network.
// Each effect is a short oscillator/noise burst so the game stays silent
// until the player first clicks (browsers block audio before a gesture).

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function audio() {
  if (muted) return null;
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, slideTo) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, vol, lowpass) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t);
}

export const sfx = {
  chop() { noiseBurst(0.09, 0.25, 900); tone(140, 0.08, 'triangle', 0.2, 70); },
  mine() { tone(520, 0.06, 'square', 0.12, 180); noiseBurst(0.05, 0.15, 2500); },
  pickup() { tone(660, 0.07, 'sine', 0.18, 990); },
  plant() { tone(300, 0.1, 'sine', 0.15, 420); },
  water() { noiseBurst(0.35, 0.16, 1400); },
  harvest() { tone(520, 0.09, 'sine', 0.2, 780); tone(780, 0.12, 'sine', 0.14, 1040); },
  eat() { tone(220, 0.08, 'triangle', 0.18, 160); tone(180, 0.1, 'triangle', 0.14, 120); },
  drink() { tone(500, 0.12, 'sine', 0.12, 700); noiseBurst(0.15, 0.08, 1200); },
  craft() { tone(880, 0.07, 'square', 0.1); tone(1174, 0.1, 'square', 0.1); },
  fire() { noiseBurst(0.4, 0.2, 700); tone(90, 0.3, 'sawtooth', 0.1, 50); },
  hurt() { tone(160, 0.2, 'sawtooth', 0.25, 60); },
  wolf() { tone(110, 0.5, 'sawtooth', 0.16, 70); tone(82, 0.6, 'sawtooth', 0.12, 55); },
  wolfDie() { tone(220, 0.25, 'sawtooth', 0.18, 40); },
  dawn() { tone(523, 0.25, 'sine', 0.16); tone(659, 0.25, 'sine', 0.16); tone(784, 0.4, 'sine', 0.16); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.2), i * 160)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.18), i * 200)); },
  error() { tone(140, 0.15, 'square', 0.12, 110); },
  click() { tone(700, 0.04, 'sine', 0.1); },
};
