// Offscreen procedural sprite cache for HELIOS 9000 v2.
// Generates warm alabaster-ivory observatory sky backdrop, stained-glass jewel orbs with
// colorblind-safe geometric glyphs, hazard nodes, specials, and Boss Weak-Point Seals (zero base64).

import { CELL_R, ORB_COLORS, VIEW_H, VIEW_W } from '../core/config.js';
import { createRng } from '../core/random.js';

const SPRITE_SIZE = CELL_R * 2 + 16;
const HALF = SPRITE_SIZE * 0.5;

export function createSpriteCache() {
  return {
    colorOrbs: ORB_COLORS.map((def) => buildGlassOrb(def)),
    specials: {
      bomb: buildBombOrb(),
      prism: buildPrismOrb(),
      laser: buildLaserOrb(),
      stone: buildStoneOrb(),
      crown: buildCrownOrb(),
      bossIntact: buildBossSealOrb(true),
      bossCracked: buildBossSealOrb(false),
      volatile: buildVolatileOverlay(),
      frostFull: buildFrostOverlay(true),
      frostCracked: buildFrostOverlay(false),
      prismNode: buildPrismNodeOverlay(),
    },
    backdrop: buildAlabasterBackdrop(),
    size: SPRITE_SIZE,
    half: HALF,
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function buildGlassOrb(def) {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const g = c.getContext('2d');
  const cx = HALF, cy = HALF, r = CELL_R - 1;

  const sh = g.createRadialGradient(cx + 2, cy + 4, r * 0.25, cx + 2, cy + 4, r + 5);
  sh.addColorStop(0, 'rgba(3, 8, 18, 0.55)');
  sh.addColorStop(1, 'rgba(3, 8, 18, 0)');
  g.fillStyle = sh; g.beginPath(); g.arc(cx + 2, cy + 4, r + 5, 0, Math.PI * 2); g.fill();

  const body = g.createRadialGradient(cx - r * 0.34, cy - r * 0.36, r * 0.08, cx, cy, r);
  body.addColorStop(0, def.light);
  body.addColorStop(0.3, def.main);
  body.addColorStop(0.82, def.dark);
  body.addColorStop(1, shadeHex(def.dark, 0.62));
  g.fillStyle = body; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();

  const ca = g.createRadialGradient(cx + r * 0.14, cy + r * 0.48, 1, cx + r * 0.08, cy + r * 0.44, r * 0.66);
  ca.addColorStop(0, 'rgba(255,255,255,0.44)');
  ca.addColorStop(0.55, hexAlpha(def.rim, 0.22));
  ca.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = ca; g.beginPath(); g.arc(cx, cy, r - 1.5, 0, Math.PI * 2); g.fill();

  g.save();
  g.translate(cx, cy + 0.5);
  g.strokeStyle = 'rgba(255,255,255,0.78)';
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.lineWidth = 2; g.lineJoin = 'round'; g.lineCap = 'round';
  drawGlyph(g, def.glyph, r * 0.42);
  g.restore();

  g.save();
  g.translate(cx - r * 0.34, cy - r * 0.36);
  g.rotate(-0.68);
  const spec = g.createRadialGradient(0, 0, 0.5, 0, 0, r * 0.38);
  spec.addColorStop(0, 'rgba(255,255,255,0.95)');
  spec.addColorStop(0.5, 'rgba(255,255,255,0.38)');
  spec.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = spec; g.beginPath(); g.ellipse(0, 0, r * 0.36, r * 0.2, 0, 0, Math.PI * 2); g.fill();
  g.restore();

  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.beginPath(); g.arc(cx + r * 0.42, cy - r * 0.34, 2, 0, Math.PI * 2); g.fill();

  const rim = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  rim.addColorStop(0, 'rgba(255,248,224,0.82)');
  rim.addColorStop(0.5, hexAlpha(def.rim, 0.55));
  rim.addColorStop(1, 'rgba(20,14,10,0.65)');
  g.strokeStyle = rim; g.lineWidth = 1.8;
  g.beginPath(); g.arc(cx, cy, r - 0.8, 0, Math.PI * 2); g.stroke();
  return c;
}

function drawGlyph(g, kind, s) {
  g.beginPath();
  if (kind === 'sun') {
    g.moveTo(0, -s); g.lineTo(s * 0.42, -s * 0.42); g.lineTo(s, 0); g.lineTo(s * 0.42, s * 0.42);
    g.lineTo(0, s); g.lineTo(-s * 0.42, s * 0.42); g.lineTo(-s, 0); g.lineTo(-s * 0.42, -s * 0.42);
    g.closePath(); g.fill(); g.stroke();
  } else if (kind === 'star') {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI * 0.5 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? s : s * 0.46;
      const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath(); g.fill(); g.stroke();
  } else if (kind === 'leaf') {
    g.moveTo(0, -s); g.quadraticCurveTo(s, -s * 0.2, 0, s); g.quadraticCurveTo(-s, -s * 0.2, 0, -s);
    g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, -s * 0.5); g.lineTo(0, s * 0.72); g.stroke();
  } else if (kind === 'wave') {
    g.arc(0, 0, s * 0.85, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.arc(0, 0, s * 0.4, 0, Math.PI * 2); g.stroke();
  } else if (kind === 'hex') {
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.5 + (i * Math.PI) / 3;
      const x = Math.cos(a) * s * 0.92, y = Math.sin(a) * s * 0.92;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath(); g.fill(); g.stroke();
  } else {
    g.moveTo(0, -s); g.lineTo(0, s); g.moveTo(-s, 0); g.lineTo(s, 0);
    g.moveTo(-s * 0.6, -s * 0.6); g.lineTo(s * 0.6, s * 0.6);
    g.moveTo(s * 0.6, -s * 0.6); g.lineTo(-s * 0.6, s * 0.6); g.stroke();
  }
}

function buildBombOrb() {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const g = c.getContext('2d');
  const cx = HALF, cy = HALF, r = CELL_R - 1;
  const h = g.createRadialGradient(cx, cy, r * 0.4, cx, cy, r + 6);
  h.addColorStop(0, 'rgba(255,132,44,0.72)'); h.addColorStop(1, 'rgba(255,100,20,0)');
  g.fillStyle = h; g.beginPath(); g.arc(cx, cy, r + 6, 0, Math.PI * 2); g.fill();
  const body = g.createRadialGradient(cx - 5, cy - 5, 2, cx, cy, r);
  body.addColorStop(0, '#fff2c2'); body.addColorStop(0.32, '#ff7726'); body.addColorStop(0.76, '#4b1e16'); body.addColorStop(1, '#1e1312');
  g.fillStyle = body; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#ffbe55'; g.lineWidth = 2.6; g.beginPath(); g.arc(cx, cy, r - 1.5, 0, Math.PI * 2); g.stroke();
  g.save(); g.translate(cx, cy);
  g.strokeStyle = '#fff5cf'; g.fillStyle = 'rgba(255,240,175,0.45)'; g.lineWidth = 2.2;
  drawGlyph(g, 'sun', r * 0.48);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    g.beginPath(); g.moveTo(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56); g.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85); g.stroke();
  }
  g.restore();
  return c;
}

function buildPrismOrb() {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const g = c.getContext('2d');
  const cx = HALF, cy = HALF, r = CELL_R - 1;
  const cols = ['#ff4d6d', '#ffb82e', '#1fd988', '#29b2ff', '#b064ff', '#ff66cf'];
  for (let i = 0; i < 6; i++) {
    g.fillStyle = cols[i]; g.beginPath(); g.moveTo(cx, cy);
    g.arc(cx, cy, r, (i * Math.PI) / 3, ((i + 1) * Math.PI) / 3); g.closePath(); g.fill();
  }
  const core = g.createRadialGradient(cx - 4, cy - 5, 1, cx, cy, r);
  core.addColorStop(0, 'rgba(255,255,255,0.95)'); core.addColorStop(0.45, 'rgba(255,255,255,0.32)'); core.addColorStop(1, 'rgba(10,14,30,0.22)');
  g.fillStyle = core; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#fff9d6'; g.lineWidth = 2.4; g.beginPath(); g.arc(cx, cy, r - 1, 0, Math.PI * 2); g.stroke();
  g.save(); g.translate(cx, cy); g.strokeStyle = '#fff'; g.lineWidth = 2.2; drawGlyph(g, 'star', r * 0.48); g.restore();
  return c;
}

function buildLaserOrb() {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const g = c.getContext('2d');
  const cx = HALF, cy = HALF, r = CELL_R - 1;
  const body = g.createRadialGradient(cx, cy, 1, cx, cy, r);
  body.addColorStop(0, '#ffffff'); body.addColorStop(0.35, '#59f2ff'); body.addColorStop(0.85, '#095f91'); body.addColorStop(1, '#042a4a');
  g.fillStyle = body; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#d4fdff'; g.lineWidth = 2.2; g.beginPath(); g.arc(cx, cy, r - 1, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(cx, cy - r * 0.65); g.lineTo(cx, cy + r * 0.65); g.moveTo(cx - r * 0.65, cy); g.lineTo(cx + r * 0.65, cy); g.stroke();
  return c;
}

function buildStoneOrb() {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const g = c.getContext('2d');
  const cx = HALF, cy = HALF, r = CELL_R - 1;
  const body = g.createRadialGradient(cx - 6, cy - 7, 2, cx, cy, r);
  body.addColorStop(0, '#d0d7e2'); body.addColorStop(0.45, '#6e7788'); body.addColorStop(0.9, '#313745'); body.addColorStop(1, '#1d212b');
  g.fillStyle = body; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#c89b54'; g.lineWidth = 2.6; g.beginPath(); g.arc(cx, cy, r - 1.5, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    g.fillStyle = '#e7be76'; g.beginPath(); g.arc(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72, 2.2, 0, Math.PI * 2); g.fill();
  }
  return c;
}

function buildCrownOrb() {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const g = c.getContext('2d');
  const cx = HALF, cy = HALF, r = CELL_R - 1;
  const h = g.createRadialGradient(cx, cy, r * 0.3, cx, cy, r + 7);
  h.addColorStop(0, 'rgba(255,224,96,0.85)'); h.addColorStop(1, 'rgba(255,190,40,0)');
  g.fillStyle = h; g.beginPath(); g.arc(cx, cy, r + 7, 0, Math.PI * 2); g.fill();
  const body = g.createRadialGradient(cx - 5, cy - 6, 2, cx, cy, r);
  body.addColorStop(0, '#fffce0'); body.addColorStop(0.4, '#ffd447'); body.addColorStop(0.85, '#b87600'); body.addColorStop(1, '#663c00');
  g.fillStyle = body; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#fff3b8'; g.lineWidth = 2.4; g.beginPath(); g.arc(cx, cy, r - 1.2, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#fff8cf'; g.strokeStyle = '#7a4900'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(cx - 10, cy + 7); g.lineTo(cx - 11, cy - 5); g.lineTo(cx - 4, cy + 1); g.lineTo(cx, cy - 9);
  g.lineTo(cx + 4, cy + 1); g.lineTo(cx + 11, cy - 5); g.lineTo(cx + 10, cy + 7); g.closePath(); g.fill(); g.stroke();
  return c;
}

function buildBossSealOrb(intact) {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const g = c.getContext('2d');
  const cx = HALF, cy = HALF, r = CELL_R;
  const h = g.createRadialGradient(cx, cy, r * 0.3, cx, cy, r + 8);
  h.addColorStop(0, intact ? 'rgba(255,190,62,0.88)' : 'rgba(255,96,52,0.92)');
  h.addColorStop(1, 'rgba(255,120,30,0)');
  g.fillStyle = h; g.beginPath(); g.arc(cx, cy, r + 8, 0, Math.PI * 2); g.fill();

  const body = g.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, r);
  if (intact) {
    body.addColorStop(0, '#fff9d9'); body.addColorStop(0.4, '#ffae33'); body.addColorStop(0.85, '#78340b'); body.addColorStop(1, '#301406');
  } else {
    body.addColorStop(0, '#fff1c2'); body.addColorStop(0.45, '#ff5336'); body.addColorStop(0.9, '#69120e'); body.addColorStop(1, '#2b0907');
  }
  g.fillStyle = body; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();

  // Brass astrolabe boss crest octagon.
  g.strokeStyle = intact ? '#ffe896' : '#ffcfad'; g.lineWidth = 2.6;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const x = cx + Math.cos(a) * (r - 2), y = cy + Math.sin(a) * (r - 2);
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath(); g.stroke();
  g.fillStyle = '#fff5d4'; g.font = '900 16px "Bahnschrift", "Segoe UI", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(intact ? 'Ⅱ' : 'Ⅰ', cx, cy + 1);
  return c;
}

function buildVolatileOverlay() {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const g = c.getContext('2d');
  const cx = HALF, cy = HALF, r = CELL_R - 1;
  g.strokeStyle = '#ff9a38'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r + 1.5, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#fff0b3'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(cx - 9, cy - 10); g.lineTo(cx - 2, cy - 2); g.lineTo(cx - 6, cy + 9); g.moveTo(cx - 2, cy - 2); g.lineTo(cx + 9, cy + 4); g.stroke();
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * 0.25 + (i * Math.PI) / 2;
    g.fillStyle = '#ff6b26'; g.strokeStyle = '#fff1c2'; g.lineWidth = 1;
    g.beginPath(); g.arc(cx + Math.cos(a) * (r - 1), cy + Math.sin(a) * (r - 1), 3.4, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  return c;
}

function buildFrostOverlay(intact) {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const g = c.getContext('2d');
  const cx = HALF, cy = HALF, r = CELL_R + 0.5;
  g.strokeStyle = intact ? '#c8f6ff' : '#9ee5ff';
  g.fillStyle = intact ? 'rgba(155,232,255,0.36)' : 'rgba(155,232,255,0.16)';
  g.lineWidth = 2.4; g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI * 0.5 + (i * Math.PI) / 3;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.88)'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(cx - 12, cy - 8); g.lineTo(cx - 2, cy - 2); g.lineTo(cx + 8, cy - 11);
  if (!intact) { g.moveTo(cx - 2, cy - 2); g.lineTo(cx + 1, cy + 12); }
  g.stroke();
  return c;
}

function buildPrismNodeOverlay() {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const g = c.getContext('2d');
  const cx = HALF, cy = HALF, r = CELL_R + 1.5;
  const grad = g.createConicGradient(0, cx, cy);
  grad.addColorStop(0, '#ff5f7e'); grad.addColorStop(0.25, '#ffd447');
  grad.addColorStop(0.5, '#1fd988'); grad.addColorStop(0.75, '#46baff'); grad.addColorStop(1, '#ff5f7e');
  g.strokeStyle = grad; g.lineWidth = 3.2; g.beginPath(); g.arc(cx, cy, r - 1, 0, Math.PI * 2); g.stroke();
  return c;
}

/** Sunlit warm alabaster-ivory & engraved-bronze observatory hall framing the sapphire stained-glass chamber. */
function buildAlabasterBackdrop() {
  const c = makeCanvas(VIEW_W, VIEW_H);
  const g = c.getContext('2d');
  const rng = createRng(9000);

  // Warm parchment-ivory skylight gradient (standout light palette vs dark-teal competitors!).
  const bg = g.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, '#f4ebd7');
  bg.addColorStop(0.5, '#e6d6b5');
  bg.addColorStop(1, '#cfba90');
  g.fillStyle = bg;
  g.fillRect(0, 0, VIEW_W, VIEW_H);

  // Soft warm sunlit radial glow from the observatory dome crown.
  const sun = g.createRadialGradient(VIEW_W * 0.5, 160, 40, VIEW_W * 0.5, 340, 680);
  sun.addColorStop(0, 'rgba(255, 252, 238, 0.78)');
  sun.addColorStop(0.55, 'rgba(235, 206, 148, 0.25)');
  sun.addColorStop(1, 'rgba(120, 88, 42, 0.14)');
  g.fillStyle = sun;
  g.fillRect(0, 0, VIEW_W, VIEW_H);

  // Delicate architectural bronze compass circles & diagonal skylight rays.
  g.strokeStyle = 'rgba(140, 98, 42, 0.16)';
  g.lineWidth = 1.6;
  for (const r of [360, 460, 560, 660]) {
    g.beginPath(); g.arc(VIEW_W * 0.5, VIEW_H * 0.52, r, 0, Math.PI * 2); g.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    g.beginPath();
    g.moveTo(VIEW_W * 0.5 + Math.cos(a) * 320, VIEW_H * 0.52 + Math.sin(a) * 320);
    g.lineTo(VIEW_W * 0.5 + Math.cos(a) * 760, VIEW_H * 0.52 + Math.sin(a) * 760);
    g.stroke();
  }

  // Subtle carved linen/sandstone paper grain.
  for (let i = 0; i < 420; i++) {
    const x = rng.range(0, VIEW_W), y = rng.range(0, VIEW_H);
    const sz = rng.range(1, 2.5);
    g.fillStyle = i % 2 === 0 ? 'rgba(255,252,244,0.34)' : 'rgba(130,96,52,0.09)';
    g.fillRect(x, y, sz, sz);
  }

  // Subtle bronze border framing the whole viewport like an illuminated celestial chart.
  g.strokeStyle = 'rgba(136, 94, 38, 0.42)';
  g.lineWidth = 2;
  g.strokeRect(10, 10, VIEW_W - 20, VIEW_H - 20);
  g.strokeStyle = 'rgba(136, 94, 38, 0.22)';
  g.lineWidth = 1;
  g.strokeRect(15, 15, VIEW_W - 30, VIEW_H - 30);

  return c;
}

function shadeHex(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${Math.round(((n >> 16) & 255) * f)},${Math.round(((n >> 8) & 255) * f)},${Math.round((n & 255) * f)})`;
}

function hexAlpha(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
