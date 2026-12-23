// Dedicated game-feel controller: hitstop micro-freezes, screen shake, cannon recoil, and tint flashes.

export function createFeel() {
  return {
    shakeTime: 0,
    shakeMag: 0,
    hitstop: 0,
    recoil: 0,
    flashAlpha: 0,
    flashColor: '#ffd98a',
  };
}

export function triggerShake(feel, magnitude, duration = 0.16) {
  feel.shakeMag = Math.max(feel.shakeMag, magnitude);
  feel.shakeTime = Math.max(feel.shakeTime, duration);
}

export function triggerHitstop(feel, seconds = 0.035) {
  feel.hitstop = Math.max(feel.hitstop, seconds);
}

export function pulseFlash(feel, color = '#ffe3a3', alpha = 0.24) {
  feel.flashColor = color;
  feel.flashAlpha = Math.max(feel.flashAlpha, alpha);
}

export function stepFeel(feel, dt) {
  if (feel.shakeTime > 0) {
    feel.shakeTime = Math.max(0, feel.shakeTime - dt);
    if (feel.shakeTime === 0) feel.shakeMag = 0;
  }
  if (feel.hitstop > 0) feel.hitstop = Math.max(0, feel.hitstop - dt);
  if (feel.recoil > 0) feel.recoil = Math.max(0, feel.recoil - dt * 5.8);
  if (feel.flashAlpha > 0) feel.flashAlpha = Math.max(0, feel.flashAlpha - dt * 1.45);
}

export function computeShakeOffset(feel, time) {
  if (feel.shakeTime <= 0 || feel.shakeMag <= 0) return { x: 0, y: 0 };
  const amp = feel.shakeMag * Math.min(1, feel.shakeTime * 5);
  return {
    x: Math.sin(time * 74) * amp,
    y: Math.cos(time * 62) * amp,
  };
}
