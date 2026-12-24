// audio.js — Suara sintetis WebAudio (tanpa file audio): dengung mesin motor,
// klakson, dering pesanan masuk, dan jingle gamelan pendek saat antar selesai.
// AudioContext dibuat malas (setelah interaksi pertama) supaya tidak diblokir.
let ctx = null;
let engineOsc = null;
let engineGain = null;
let muted = false;

function ensureContext() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  } catch (e) { ctx = null; }
  return ctx;
}

// Dipanggil dari input pertama (keydown / klik) — unlock audio browser.
export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

// Dengung mesin mengikuti kecepatan motor (0..1). Jalan kaki = mesin mati.
export function engineSound(speedNorm, onMotor) {
  if (!ctx || !engineOsc || !engineGain) return;
  const target = muted || !onMotor ? 0 : 0.02 + speedNorm * 0.05;
  engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  engineOsc.frequency.setTargetAtTime(55 + speedNorm * 130, ctx.currentTime, 0.1);
}

function blip(freq, startAt, dur, type, vol) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + startAt;
  const o = ctx.createOscillator();
  o.type = type || 'sine';
  o.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol || 0.14, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.05);
}

// Klakson motor: dua nada "tet-tet".
export function hornSound() {
  ensureContext();
  blip(392, 0, 0.14, 'square', 0.08);
  blip(392, 0.18, 0.16, 'square', 0.08);
}

// Dering pesanan masuk: lonceng tiga nada naik.
export function orderRingSound() {
  ensureContext();
  blip(880, 0, 0.25, 'sine', 0.16);
  blip(1174, 0.14, 0.25, 'sine', 0.16);
  blip(1568, 0.28, 0.4, 'sine', 0.16);
}

// Jingle gamelan pendek (laras pelog-ish) saat pesanan selesai.
export function gamelanJingleSound(stars) {
  ensureContext();
  const notes = [523.25, 587.33, 698.46, 783.99, 880.0, 1046.5];
  const count = stars >= 3 ? 6 : stars === 2 ? 5 : 4;
  for (let i = 0; i < count; i++) blip(notes[i], i * 0.13, 0.5, 'triangle', 0.15);
  blip(261.63, 0, 0.8, 'sine', 0.1);
}

// Bunyi "duk" pelan saat menabrak.
export function bumpSound() {
  ensureContext();
  blip(90, 0, 0.12, 'sine', 0.2);
}

// Bunyi kereta mendekat (peringatan perlintasan).
export function trainWhistleSound() {
  ensureContext();
  blip(622, 0, 0.5, 'sine', 0.1);
  blip(622, 0.55, 0.7, 'sine', 0.1);
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
