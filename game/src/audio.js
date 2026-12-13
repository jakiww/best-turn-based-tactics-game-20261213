// audio.js — every sound is synthesized with WebAudio: no files, no network.
// A low sea-wash loop under short blips for select, move, hit, miss, heal
// and the win/lose stingers. M toggles mute; the context starts on the
// first user gesture, as browsers require.

let ctx = null;
let muted = false;
let master = null;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);
  seaWash();
  return ctx;
}

function seaWash() {
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = ctx.createGain();
  gain.gain.value = 0.05;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(gain.gain);
  src.connect(filter).connect(gain).connect(master);
  src.start();
  lfo.start();
}

function tone(freq, dur, type = 'sine', vol = 0.18, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  if (ctx.state === 'suspended') ctx.resume();
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  unlock() { if (!muted) ensure(); },
  select() { tone(660, 0.07, 'triangle', 0.1); },
  move() { tone(220, 0.12, 'sine', 0.08, 330); },
  hit() { tone(160, 0.16, 'square', 0.14, 70); tone(90, 0.2, 'sine', 0.2, 50); },
  // A shove sounds like a shove: low thump sliding down, then the splash
  // or slam it ends in — distinct from a plain hit so combos are audible.
  push() { tone(140, 0.22, 'triangle', 0.16, 60); tone(520, 0.18, 'sine', 0.06, 240, 0.08); },
  miss() { tone(880, 0.14, 'sine', 0.07, 520); },
  heal() { tone(523, 0.16, 'triangle', 0.12); tone(784, 0.22, 'triangle', 0.12, null, 0.1); },
  death() { tone(392, 0.3, 'triangle', 0.14, 196); },
  level() { [523, 659, 784].forEach((f, i) => tone(f, 0.16, 'triangle', 0.12, null, i * 0.09)); },
  turn() { tone(440, 0.1, 'triangle', 0.1); tone(587, 0.14, 'triangle', 0.1, null, 0.09); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.14, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.32, 'triangle', 0.13, null, i * 0.16)); },
  toggleMute() { muted = !muted; return muted; },
  get muted() { return muted; },
};
