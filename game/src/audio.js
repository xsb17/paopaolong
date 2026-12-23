// Procedural Web Audio sound engine for HELIOS 9000.
// Synthesizes crisp glass, brass, laser, frost, and harmonic feedback with zero external audio files.

let ctx = null;
let master = null;
let noiseBuffer = null;
let muted = false;

/** Lazily initialize and resume AudioContext on the first user gesture. */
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
    } catch {
      ctx = null;
      master = null;
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

export function setMuted(nextMuted) {
  muted = Boolean(nextMuted);
  if (master && ctx) {
    master.gain.setTargetAtTime(muted ? 0 : 0.42, ctx.currentTime, 0.015);
  }
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  setMuted(!muted);
  return muted;
}

/** Play crisp pneumatic brass launch thump and harmonic whoosh when firing an orb. */
export function playLaunchSound(isSpecial = false) {
  const ac = ready();
  if (!ac) return;
  const now = ac.currentTime;
  tone(ac, 'triangle', isSpecial ? 240 : 185, isSpecial ? 620 : 410, now, 0.12, 0.24);
  tone(ac, 'sine', 95, 58, now, 0.09, 0.2);
  burstNoise(ac, now, 0.08, isSpecial ? 1800 : 1200, 0.07);
}

/** Play crystalline ping rising in pitch with each wall rebound. */
export function playWallBounceSound(bounceIndex = 1) {
  const ac = ready();
  if (!ac) return;
  const now = ac.currentTime;
  const base = 540 * Math.pow(1.22, Math.min(bounceIndex, 3));
  tone(ac, 'sine', base, base * 1.16, now, 0.09, 0.18);
  tone(ac, 'triangle', base * 2, base * 2.02, now, 0.06, 0.07);
}

/** Play soft hollow glass tap when an orb snaps into the hex canopy. */
export function playBubbleStickSound(speedRatio = 1) {
  const ac = ready();
  if (!ac) return;
  const now = ac.currentTime;
  const vol = 0.12 + 0.08 * Math.min(1, speedRatio);
  tone(ac, 'sine', 290, 140, now, 0.075, vol);
  tone(ac, 'triangle', 640, 480, now, 0.04, vol * 0.45);
}

/** Play sparkling harmonic chime cascade scaled by cluster size and combo streak. */
export function playClusterPopSound(clusterSize = 3, combo = 1) {
  const ac = ready();
  if (!ac) return;
  const now = ac.currentTime;
  const scale = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3, 784.0];
  const root = Math.min(scale.length - 4, Math.max(0, combo - 1));
  const count = Math.min(6, Math.max(3, clusterSize));
  for (let i = 0; i < count; i++) {
    const t = now + i * 0.032;
    const freq = scale[(root + i) % scale.length] * (root + i >= scale.length ? 2 : 1);
    tone(ac, 'sine', freq, freq * 1.24, t, 0.16, 0.16);
    tone(ac, 'triangle', freq * 2, freq * 2.06, t, 0.07, 0.05);
  }
}

/** Play descending bell arpeggio as disconnected orbs tumble into buckets. */
export function playAvalancheDropSound(dropCount = 1) {
  const ac = ready();
  if (!ac) return;
  const now = ac.currentTime;
  const notes = [880, 740, 659.3, 587.3, 523.3];
  const n = Math.min(5, Math.max(1, dropCount));
  for (let i = 0; i < n; i++) {
    tone(ac, 'sine', notes[i], notes[i] * 0.94, now + i * 0.045, 0.15, 0.11);
  }
}

/** Play metallic coin-bell resonance matching the bottom collector bucket multiplier. */
export function playBucketCatchSound(multiplier = 1) {
  const ac = ready();
  if (!ac) return;
  const now = ac.currentTime;
  const pitch = 440 + multiplier * 95;
  tone(ac, 'triangle', pitch, pitch * 1.03, now, 0.12, 0.13);
  if (multiplier >= 3) {
    tone(ac, 'sine', pitch * 1.5, pitch * 1.5, now + 0.03, 0.16, 0.09);
  }
}

/** Play deep sub-bass boom and brass shockwave roar for Solar Bomb detonation. */
export function playBombExplosionSound() {
  const ac = ready();
  if (!ac) return;
  const now = ac.currentTime;
  tone(ac, 'sawtooth', 140, 32, now, 0.34, 0.28);
  tone(ac, 'sine', 92, 26, now, 0.38, 0.32);
  burstNoise(ac, now, 0.34, 620, 0.28);
  burstNoise(ac, now + 0.04, 0.22, 1600, 0.12);
}

/** Play resonant harmonic sweep for Helios Laser piercing beams. */
export function playLaserPierceSound() {
  const ac = ready();
  if (!ac) return;
  const now = ac.currentTime;
  tone(ac, 'sawtooth', 1320, 280, now, 0.24, 0.18);
  tone(ac, 'sine', 1980, 740, now, 0.22, 0.14);
  burstNoise(ac, now, 0.18, 2800, 0.11);
}

/** Play radiant major-9th glass chord swell for Prism wildcard activation. */
export function playPrismMatchSound() {
  const ac = ready();
  if (!ac) return;
  const now = ac.currentTime;
  [392.0, 493.9, 587.3, 740.0, 880.0].forEach((f, idx) => {
    tone(ac, 'sine', f, f * 1.01, now + idx * 0.025, 0.36, 0.11);
  });
}

/** Play brittle ice fracture sound when cracking or shattering a Frost Seal. */
export function playFrostCrackSound(broken = false) {
  const ac = ready();
  if (!ac) return;
  const now = ac.currentTime;
  const base = broken ? 1480 : 1080;
  tone(ac, 'triangle', base, base * 0.72, now, 0.09, 0.16);
  burstNoise(ac, now, broken ? 0.14 : 0.06, broken ? 3600 : 2600, broken ? 0.16 : 0.09);
}

/** Play tense crackle and punch for Volatile Core ignition or overheat. */
export function playVolatileIgniteSound(exploded = true) {
  const ac = ready();
  if (!ac) return;
  const now = ac.currentTime;
  if (exploded) {
    tone(ac, 'sawtooth', 260, 48, now, 0.26, 0.24);
    burstNoise(ac, now, 0.22, 1100, 0.22);
  } else {
    tone(ac, 'square', 340, 520, now, 0.09, 0.09);
  }
}

/** Play shimmering descending frost chord for Cryo Lock activation. */
export function playCryoFreezeSound() {
  const ac = ready();
  if (!ac) return;
  const now = ac.currentTime;
  [1046.5, 784.0, 659.3, 523.3].forEach((f, idx) => {
    tone(ac, 'sine', f, f * 0.985, now + idx * 0.04, 0.28, 0.11);
  });
  burstNoise(ac, now, 0.26, 3200, 0.08);
}

/** Play delicate mechanical chime when swapping loaded and reserve orbs. */
export function playSwapChime() {
  const ac = ready();
  if (!ac) return;
  const now = ac.currentTime;
  tone(ac, 'sine', 520, 680, now, 0.055, 0.12);
  tone(ac, 'sine', 680, 520, now + 0.045, 0.055, 0.09);
}

/** Play heavy brass piston clunk when the ceiling press descends one row. */
export function playPressureAdvanceSound() {
  const ac = ready();
  if (!ac) return;
  const now = ac.currentTime;
  tone(ac, 'sawtooth', 110, 64, now, 0.24, 0.18);
  tone(ac, 'triangle', 165, 96, now + 0.06, 0.2, 0.14);
}

/** Play subtle low pulse when orbs crowd near the danger horizon. */
export function playDangerPulseSound(urgency = 0.5) {
  const ac = ready();
  if (!ac) return;
  const now = ac.currentTime;
  tone(ac, 'sine', 82 + urgency * 24, 54, now, 0.18, 0.08 + urgency * 0.08);
}

/** Play uplifting golden chord sweep when entering HELIOS 9000 Overdrive. */
export function playOverdriveStartSound() {
  const ac = ready();
  if (!ac) return;
  const now = ac.currentTime;
  [261.6, 329.6, 392.0, 523.3, 659.3, 784.0].forEach((f, i) => {
    tone(ac, 'triangle', f, f * 1.02, now + i * 0.045, 0.42, 0.13);
  });
}

/** Play triumphant ascending fanfare when clearing a stage or campaign. */
export function playStageClearFanfare() {
  const ac = ready();
  if (!ac) return;
  const now = ac.currentTime;
  [392.0, 493.9, 587.3, 784.0, 987.8].forEach((f, i) => {
    tone(ac, 'triangle', f, f, now + i * 0.075, 0.36, 0.15);
    tone(ac, 'sine', f * 0.5, f * 0.5, now + i * 0.075, 0.38, 0.09);
  });
}

/** Play warm descending minor cadence on Game Over. */
export function playGameOverSting() {
  const ac = ready();
  if (!ac) return;
  const now = ac.currentTime;
  [392.0, 349.2, 311.1, 261.6, 196.0].forEach((f, i) => {
    tone(ac, 'triangle', f, f * 0.96, now + i * 0.11, 0.38, 0.14);
  });
}

/** Play crisp glass tick for menu and HUD button interaction. */
export function playUiClick() {
  const ac = ready();
  if (!ac) return;
  tone(ac, 'sine', 760, 520, ac.currentTime, 0.045, 0.1);
}

function ready() {
  if (muted || !ctx || !master || ctx.state !== 'running') return null;
  return ctx;
}

function tone(ac, type, startFreq, endFreq, startTime, duration, peakGain) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, startFreq), startTime);
  if (endFreq !== startFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
  }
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
    data[i] = (seed / 2147483648) - 1;
  }
  return buffer;
}
