// Visual feedback FX system: glass shatter shards, bounce sparks, shockwave rings,
// laser beams, wall flashes, floating score callouts, and celebratory confetti.

import { CHAMBER_BOTTOM, CHAMBER_X, CHAMBER_W } from './config.js';

export function createEffects() {
  return {
    shards: [],
    rings: [],
    beams: [],
    popups: [],
    wallFlashes: [],
    shakeTime: 0,
    shakeMag: 0,
    hitstop: 0,
    flashAlpha: 0,
    flashColor: '#ffd98a',
  };
}

export function clearEffects(fx) {
  fx.shards.length = 0;
  fx.rings.length = 0;
  fx.beams.length = 0;
  fx.popups.length = 0;
  fx.wallFlashes.length = 0;
  fx.shakeTime = 0;
  fx.shakeMag = 0;
  fx.hitstop = 0;
  fx.flashAlpha = 0;
}

export function addShake(fx, magnitude, duration = 0.16) {
  fx.shakeMag = Math.max(fx.shakeMag, magnitude);
  fx.shakeTime = Math.max(fx.shakeTime, duration);
}

export function addScreenFlash(fx, color = '#ffe3a3', alpha = 0.25) {
  fx.flashColor = color;
  fx.flashAlpha = Math.max(fx.flashAlpha, alpha);
}

export function spawnPopBurst(fx, x, y, color, rng, count = 10, scale = 1) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + rng.range(-0.28, 0.28);
    const spd = rng.range(90, 320) * scale;
    fx.shards.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - rng.range(30, 120),
      size: rng.range(3.5, 8.5) * scale,
      color,
      life: rng.range(0.38, 0.72),
      maxLife: 0.72,
      rot: rng.range(0, Math.PI * 2),
      vrot: rng.range(-9, 9),
      shape: i % 3 === 0 ? 'shard' : i % 3 === 1 ? 'spark' : 'bubble',
      gravity: i % 3 === 1 ? 180 : 540,
    });
  }
  fx.rings.push({
    x,
    y,
    r: 10 * scale,
    maxR: 48 * scale,
    color,
    lineWidth: 4 * scale,
    life: 0.34,
    maxLife: 0.34,
  });
}

export function spawnWallBounceSparks(fx, x, y, wall, color, rng) {
  const dir = wall === 'left' ? 1 : -1;
  fx.wallFlashes.push({ x, y, wall, life: 0.28, maxLife: 0.28, color });
  for (let i = 0; i < 8; i++) {
    const a = rng.range(-1.1, 1.1);
    const spd = rng.range(120, 300);
    fx.shards.push({
      x,
      y,
      vx: dir * Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      size: rng.range(2.5, 5.5),
      color: i % 2 === 0 ? '#ffe7a3' : color,
      life: rng.range(0.22, 0.42),
      maxLife: 0.42,
      rot: 0,
      vrot: 0,
      shape: 'spark',
      gravity: 160,
    });
  }
}

export function spawnShockwave(fx, x, y, maxR, color = '#ff9d4a', lineWidth = 8) {
  fx.rings.push({
    x,
    y,
    r: 16,
    maxR,
    color,
    lineWidth,
    life: 0.48,
    maxLife: 0.48,
  });
}

export function spawnLaserBeam(fx, points, color = '#6df7ff') {
  fx.beams.push({
    points: points.map((p) => ({ x: p.x, y: p.y })),
    color,
    life: 0.46,
    maxLife: 0.46,
  });
}

export function spawnPopup(fx, x, y, text, color = '#fff2c2', size = 20, life = 1.05, banner = false) {
  // Prevent overlapping popups in the same vertical slot (e.g., simultaneous bucket catches).
  const cx = Math.max(CHAMBER_X + 64, Math.min(CHAMBER_X + CHAMBER_W - 64, x));
  let cy = y;
  for (let i = 0; i < fx.popups.length; i++) {
    const o = fx.popups[i];
    if (Math.abs(o.x - cx) < 92 && Math.abs(o.y - cy) < 28) {
      cy -= 28;
    }
  }
  fx.popups.push({
    x: cx,
    y: cy,
    vy: banner ? -22 : -48,
    text,
    color,
    size,
    life,
    maxLife: life,
    banner,
  });
}

export function spawnConfetti(fx, rng, count = 44) {
  const colors = ['#ffdf7d', '#ff5e6c', '#24df90', '#2db5ff', '#b66bff', '#fff6dc'];
  for (let i = 0; i < count; i++) {
    fx.shards.push({
      x: CHAMBER_X + rng.range(20, CHAMBER_W - 20),
      y: CHAMBER_BOTTOM - rng.range(180, 460),
      vx: rng.range(-180, 180),
      vy: rng.range(-360, -110),
      size: rng.range(5, 9),
      color: rng.pick(colors),
      life: rng.range(1.1, 1.9),
      maxLife: 1.9,
      rot: rng.range(0, Math.PI * 2),
      vrot: rng.range(-8, 8),
      shape: 'shard',
      gravity: 360,
    });
  }
}

export function stepEffects(fx, dt) {
  if (fx.shakeTime > 0) {
    fx.shakeTime = Math.max(0, fx.shakeTime - dt);
    if (fx.shakeTime === 0) fx.shakeMag = 0;
  }
  if (fx.flashAlpha > 0) {
    fx.flashAlpha = Math.max(0, fx.flashAlpha - dt * 1.45);
  }

  for (let i = fx.shards.length - 1; i >= 0; i--) {
    const p = fx.shards[i];
    p.life -= dt;
    if (p.life <= 0) {
      fx.shards.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vrot * dt;
    p.vx *= 0.992;
  }

  for (let i = fx.rings.length - 1; i >= 0; i--) {
    const r = fx.rings[i];
    r.life -= dt;
    if (r.life <= 0) {
      fx.rings.splice(i, 1);
      continue;
    }
    const t = 1 - r.life / r.maxLife;
    r.r = r.maxR * (1 - Math.pow(1 - t, 3));
  }

  for (let i = fx.beams.length - 1; i >= 0; i--) {
    fx.beams[i].life -= dt;
    if (fx.beams[i].life <= 0) fx.beams.splice(i, 1);
  }

  for (let i = fx.wallFlashes.length - 1; i >= 0; i--) {
    fx.wallFlashes[i].life -= dt;
    if (fx.wallFlashes[i].life <= 0) fx.wallFlashes.splice(i, 1);
  }

  for (let i = fx.popups.length - 1; i >= 0; i--) {
    const pop = fx.popups[i];
    pop.life -= dt;
    if (pop.life <= 0) {
      fx.popups.splice(i, 1);
      continue;
    }
    pop.y += pop.vy * dt;
    pop.vy *= 0.95;
  }
}
