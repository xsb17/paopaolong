// Procedural Web Audio SFX synthesizer for HELIOS 9000.
// Zero external audio files; every game interaction has a named, layered sound cue.

import { startAmbientMusic, stopAmbientMusic } from './music.js';

let ctx = null;
let master = null;
let noiseBuffer = null;
let muted = false;

export function unlockAudio() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!ctx) {
    try {
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.42;
      master.connect(ctx.destination);
      noiseBuffer = buildNoiseBuffer(ctx);
      startAmbientMusic(ctx, master);
    } catch {
      ctx = null; master = null; return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function setMuted(next) {
  muted = Boolean(next);
  if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.42, ctx.currentTime, 0.015);
  if (muted) stopAmbientMusic();
  else if (ctx && master) startAmbientMusic(ctx, master);
}

export function isMuted() { return muted; }
export function toggleMute() { setMuted(!muted); return muted; }

export function playLaunchSound(isSpecial = false) {
  const ac = ready(); if (!ac) return;
  const t = ac.currentTime;
  tone(ac, 'triangle', isSpecial ? 240 : 185, isSpecial ? 620 : 410, t, 0.12, 0.24);
  tone(ac, 'sine', 95, 58, t, 0.09, 0.2);
  burstNoise(ac, t, 0.08, isSpecial ? 1800 : 1200, 0.07);
}

export function playWallBounceSound(bounceIndex = 1) {
  const ac = ready(); if (!ac) return;
  const t = ac.currentTime;
  const base = 540 * Math.pow(1.22, Math.min(bounceIndex, 3));
  tone(ac, 'sine', base, base * 1.16, t, 0.09, 0.18);
  tone(ac, 'triangle', base * 2, base * 2.02, t, 0.06, 0.07);
}

export function playBubbleStickSound(speedRatio = 1) {
  const ac = ready(); if (!ac) return;
  const t = ac.currentTime;
  const vol = 0.12 + 0.08 * Math.min(1, speedRatio);
  tone(ac, 'sine', 290, 140, t, 0.075, vol);
  tone(ac, 'triangle', 640, 480, t, 0.04, vol * 0.45);
}

export function playClusterPopSound(clusterSize = 3, combo = 1) {
  const ac = ready(); if (!ac) return;
  const t = ac.currentTime;
  const scale = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3, 784.0];
  const root = Math.min(scale.length - 4, Math.max(0, combo - 1));
  const count = Math.min(6, Math.max(3, clusterSize));
  for (let i = 0; i < count; i++) {
    const f = scale[(root + i) % scale.length] * (root + i >= scale.length ? 2 : 1);
    tone(ac, 'sine', f, f * 1.24, t + i * 0.032, 0.16, 0.16);
    tone(ac, 'triangle', f * 2, f * 2.06, t + i * 0.032, 0.07, 0.05);
  }
}

export function playAvalancheDropSound(dropCount = 1) {
  const ac = ready(); if (!ac) return;
  const t = ac.currentTime;
  const notes = [880, 740, 659.3, 587.3, 523.3];
  for (let i = 0; i < Math.min(5, Math.max(1, dropCount)); i++) {
    tone(ac, 'sine', notes[i], notes[i] * 0.94, t + i * 0.045, 0.15, 0.11);
  }
}

export function playBucketCatchSound(multiplier = 1) {
  const ac = ready(); if (!ac) return;
  const t = ac.currentTime;
  const p = 440 + multiplier * 95;
  tone(ac, 'triangle', p, p * 1.03, t, 0.12, 0.13);
  if (multiplier >= 3) tone(ac, 'sine', p * 1.5, p * 1.5, t + 0.03, 0.16, 0.09);
}

export function playBombExplosionSound() {
  const ac = ready(); if (!ac) return;
  const t = ac.currentTime;
  tone(ac, 'sawtooth', 140, 32, t, 0.34, 0.28);
  tone(ac, 'sine', 92, 26, t, 0.38, 0.32);
  burstNoise(ac, t, 0.34, 620, 0.28);
  burstNoise(ac, t + 0.04, 0.22, 1600, 0.12);
}

export function playLaserPierceSound() {
  const ac = ready(); if (!ac) return;
  const t = ac.currentTime;
  tone(ac, 'sawtooth', 1320, 280, t, 0.24, 0.18);
  tone(ac, 'sine', 1980, 740, t, 0.22, 0.14);
  burstNoise(ac, t, 0.18, 2800, 0.11);
}

export function playPrismMatchSound() {
  const ac = ready(); if (!ac) return;
  const t = ac.currentTime;
  [392.0, 493.9, 587.3, 740.0, 880.0].forEach((f, i) => tone(ac, 'sine', f, f * 1.01, t + i * 0.025, 0.36, 0.11));
}

export function playFrostCrackSound(broken = false) {
  const ac = ready(); if (!ac) return;
  const t = ac.currentTime;
  const b = broken ? 1480 : 1080;
  tone(ac, 'triangle', b, b * 0.72, t, 0.09, 0.16);
  burstNoise(ac, t, broken ? 0.14 : 0.06, broken ? 3600 : 2600, broken ? 0.16 : 0.09);
}

export function playVolatileIgniteSound(exploded = true) {
  const ac = ready(); if (!ac) return;
  const t = ac.currentTime;
  if (exploded) { tone(ac, 'sawtooth', 260, 48, t, 0.26, 0.24); burstNoise(ac, t, 0.22, 1100, 0.22); }
  else tone(ac, 'square', 340, 520, t, 0.09, 0.09);
}

export function playCryoFreezeSound() {
  const ac = ready(); if (!ac) return;
  const t = ac.currentTime;
  [1046.5, 784.0, 659.3, 523.3].forEach((f, i) => tone(ac, 'sine', f, f * 0.985, t + i * 0.04, 0.28, 0.11));
  burstNoise(ac, t, 0.26, 3200, 0.08);
}

export function playSwapChime() {
  const ac = ready(); if (!ac) return;
  const t = ac.currentTime;
  tone(ac, 'sine', 520, 680, t, 0.055, 0.12);
  tone(ac, 'sine', 680, 520, t + 0.045, 0.055, 0.09);
}

export function playPressureAdvanceSound() {
  const ac = ready(); if (!ac) return;
  const t = ac.currentTime;
  tone(ac, 'sawtooth', 110, 64, t, 0.24, 0.18);
  tone(ac, 'triangle', 165, 96, t + 0.06, 0.2, 0.14);
}

export function playDangerPulseSound(urgency = 0.5) {
  const ac = ready(); if (!ac) return;
  tone(ac, 'sine', 82 + urgency * 24, 54, ac.currentTime, 0.18, 0.08 + urgency * 0.08);
}

export function playOverdriveStartSound() {
  const ac = ready(); if (!ac) return;
  const t = ac.currentTime;
  [261.6, 329.6, 392.0, 523.3, 659.3, 784.0].forEach((f, i) => tone(ac, 'triangle', f, f * 1.02, t + i * 0.045, 0.42, 0.13));
}

export function playStageClearFanfare() {
  const ac = ready(); if (!ac) return;
  const t = ac.currentTime;
  [392.0, 493.9, 587.3, 784.0, 987.8].forEach((f, i) => {
    tone(ac, 'triangle', f, f, t + i * 0.075, 0.36, 0.15);
    tone(ac, 'sine', f * 0.5, f * 0.5, t + i * 0.075, 0.38, 0.09);
  });
}

export function playGameOverSting() {
  const ac = ready(); if (!ac) return;
  const t = ac.currentTime;
  [392.0, 349.2, 311.1, 261.6, 196.0].forEach((f, i) => tone(ac, 'triangle', f, f * 0.96, t + i * 0.11, 0.38, 0.14));
}

export function playUiClick() {
  const ac = ready(); if (!ac) return;
  tone(ac, 'sine', 760, 520, ac.currentTime, 0.045, 0.1);
}

function ready() { return !muted && ctx && master && ctx.state === 'running' ? ctx : null; }

function tone(ac, type, startFreq, endFreq, startTime, duration, peakGain) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, startFreq), startTime);
  if (endFreq !== startFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.015, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  osc.connect(gain);
  gain.connect(master);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

function burstNoise(ac, startTime, duration, cutoffHz, peakGain) {
  if (!noiseBuffer) return;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(cutoffHz, startTime);
  filter.Q.value = 1.4;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(peakGain, startTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(startTime);
  src.stop(startTime + duration + 0.02);
}

function buildNoiseBuffer(ac) {
  const len = Math.floor(ac.sampleRate * 0.45);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 0x51a7c3;
  for (let i = 0; i < len; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed / 2147483648 - 1;
  }
  return buffer;
}
