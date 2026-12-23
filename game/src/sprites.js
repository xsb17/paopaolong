// Offscreen procedural sprite cache for HELIOS 9000.
// Generates jewel-like blown-glass orbs with internal colorblind glyphs, hazard overlays,
// special ball textures, and the static twilight observatory sky layer (zero base64 assets).

import {
  CELL_R,
  ORB_COLORS,
  VIEW_H,
  VIEW_W,
} from './config.js';
import { createRng } from './random.js';

const SPRITE_SIZE = CELL_R * 2 + 16; // 62x62 includes soft drop shadow & outer bloom
const HALF = SPRITE_SIZE * 0.5;

export function createSpriteCache() {
  const colorOrbs = ORB_COLORS.map((def) => buildGlassOrb(def));
  const specials = {
    bomb: buildBombOrb(),
    prism: buildPrismOrb(),
    laser: buildLaserOrb(),
    stone: buildStoneOrb(),
    crown: buildCrownOrb(),
    volatile: buildVolatileOverlay(),
    frostFull: buildFrostOverlay(true),
    frostCracked: buildFrostOverlay(false),
    prismNode: buildPrismNodeOverlay(),
  };
  const backdrop = buildBackdropLayer();
  return { colorOrbs, specials, backdrop, size: SPRITE_SIZE, half: HALF };
}

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function buildGlassOrb(def) {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const g = c.getContext('2d');
  const cx = HALF;
  const cy = HALF;
  const r = CELL_R - 1;

  // Soft contact shadow below-right.
  const shadow = g.createRadialGradient(cx + 2, cy + 4, r * 0.25, cx + 2, cy + 4, r + 5);
  shadow.addColorStop(0, 'rgba(3, 8, 18, 0.55)');
  shadow.addColorStop(1, 'rgba(3, 8, 18, 0)');
  g.fillStyle = shadow;
  g.beginPath();
  g.arc(cx + 2, cy + 4, r + 5, 0, Math.PI * 2);
  g.fill();

  // Outer jewel sphere gradient with rich subsurface scatter.
  const body = g.createRadialGradient(cx - r * 0.34, cy - r * 0.36, r * 0.08, cx, cy, r);
  body.addColorStop(0, def.light);
  body.addColorStop(0.28, def.main);
  body.addColorStop(0.82, def.dark);
  body.addColorStop(1, shadeHex(def.dark, 0.62));
  g.fillStyle = body;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();

  // Warm bottom caustic bounce refraction inside the glass sphere.
  const caustic = g.createRadialGradient(cx + r * 0.14, cy + r * 0.48, 1, cx + r * 0.08, cy + r * 0.44, r * 0.68);
  caustic.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
  caustic.addColorStop(0.55, hexAlpha(def.rim, 0.22));
  caustic.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = caustic;
  g.beginPath();
  g.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
  g.fill();

  // Inner distinctive emblem for colorblind accessibility & arcade legibility.
  g.save();
  g.translate(cx, cy + 0.5);
  g.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  g.fillStyle = 'rgba(255, 255, 255, 0.22)';
  g.lineWidth = 2;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  drawGlyph(g, def.glyph, r * 0.42);
  g.restore();

  // Crisp top-left curved glass specular highlight + secondary pinpoint glint.
  g.save();
  g.translate(cx - r * 0.34, cy - r * 0.36);
  g.rotate(-0.68);
  const spec = g.createRadialGradient(0, 0, 0.5, 0, 0, r * 0.38);
  spec.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
  spec.addColorStop(0.5, 'rgba(255, 255, 255, 0.38)');
  spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = spec;
  g.beginPath();
  g.ellipse(0, 0, r * 0.36, r * 0.2, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();

  g.fillStyle = 'rgba(255, 255, 255, 0.78)';
  g.beginPath();
  g.arc(cx + r * 0.42, cy - r * 0.34, 2, 0, Math.PI * 2);
  g.fill();

  // Subtle metallic rim bezel uniting the jewel aesthetic.
  const rim = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  rim.addColorStop(0, 'rgba(255, 248, 224, 0.72)');
  rim.addColorStop(0.5, hexAlpha(def.rim, 0.55));
  rim.addColorStop(1, 'rgba(20, 14, 10, 0.65)');
  g.strokeStyle = rim;
  g.lineWidth = 1.8;
  g.beginPath();
  g.arc(cx, cy, r - 0.8, 0, Math.PI * 2);
  g.stroke();

  return c;
}

function drawGlyph(g, kind, s) {
  g.beginPath();
  if (kind === 'sun') {
    g.moveTo(0, -s);
    g.lineTo(s * 0.42, -s * 0.42);
    g.lineTo(s, 0);
    g.lineTo(s * 0.42, s * 0.42);
    g.lineTo(0, s);
    g.lineTo(-s * 0.42, s * 0.42);
    g.lineTo(-s, 0);
    g.lineTo(-s * 0.42, -s * 0.42);
    g.closePath();
    g.fill();
    g.stroke();
  } else if (kind === 'star') {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI * 0.5 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? s : s * 0.46;
      const x = Math.cos(a) * rad;
      const y = Math.sin(a) * rad;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
    g.stroke();
  } else if (kind === 'leaf') {
    g.moveTo(0, -s);
    g.quadraticCurveTo(s, -s * 0.2, 0, s);
    g.quadraticCurveTo(-s, -s * 0.2, 0, -s);
    g.closePath();
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(0, -s * 0.5);
    g.lineTo(0, s * 0.72);
    g.stroke();
  } else if (kind === 'wave') {
    g.arc(0, 0, s * 0.85, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(0, 0, s * 0.4, 0, Math.PI * 2);
    g.stroke();
  } else if (kind === 'hex') {
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.5 + (i * Math.PI) / 3;
      const x = Math.cos(a) * s * 0.92;
      const y = Math.sin(a) * s * 0.92;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
    g.stroke();
  } else {
    g.moveTo(0, -s);
    g.lineTo(0, s);
    g.moveTo(-s, 0);
    g.lineTo(s, 0);
    g.moveTo(-s * 0.6, -s * 0.6);
    g.lineTo(s * 0.6, s * 0.6);
    g.moveTo(s * 0.6, -s * 0.6);
    g.lineTo(-s * 0.6, s * 0.6);
    g.stroke();
  }
}

function buildBombOrb() {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const g = c.getContext('2d');
  const cx = HALF;
  const cy = HALF;
  const r = CELL_R - 1;

  const halo = g.createRadialGradient(cx, cy, r * 0.4, cx, cy, r + 6);
  halo.addColorStop(0, 'rgba(255, 132, 44, 0.72)');
  halo.addColorStop(1, 'rgba(255, 100, 20, 0)');
  g.fillStyle = halo;
  g.beginPath();
  g.arc(cx, cy, r + 6, 0, Math.PI * 2);
  g.fill();

  const body = g.createRadialGradient(cx - 5, cy - 5, 2, cx, cy, r);
  body.addColorStop(0, '#fff2c2');
  body.addColorStop(0.32, '#ff7726');
  body.addColorStop(0.75, '#4b1e16');
  body.addColorStop(1, '#1e1312');
  g.fillStyle = body;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();

  g.strokeStyle = '#ffbe55';
  g.lineWidth = 2.6;
  g.beginPath();
  g.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
  g.stroke();

  // Solar core star emblem.
  g.save();
  g.translate(cx, cy);
  g.strokeStyle = '#fff5cf';
  g.fillStyle = 'rgba(255, 240, 175, 0.45)';
  g.lineWidth = 2.2;
  drawGlyph(g, 'sun', r * 0.48);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    g.beginPath();
    g.moveTo(Math.cos(a) * (r * 0.56), Math.sin(a) * (r * 0.56));
    g.lineTo(Math.cos(a) * (r * 0.85), Math.sin(a) * (r * 0.85));
    g.stroke();
  }
  g.restore();
  return c;
}

function buildPrismOrb() {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const g = c.getContext('2d');
  const cx = HALF;
  const cy = HALF;
  const r = CELL_R - 1;

  const halo = g.createRadialGradient(cx, cy, r * 0.3, cx, cy, r + 6);
  halo.addColorStop(0, 'rgba(255, 244, 180, 0.78)');
  halo.addColorStop(1, 'rgba(130, 220, 255, 0)');
  g.fillStyle = halo;
  g.beginPath();
  g.arc(cx, cy, r + 6, 0, Math.PI * 2);
  g.fill();

  const colors = ['#ff4d6d', '#ffb82e', '#24df90', '#2db5ff', '#b66bff', '#ff6cd4'];
  for (let i = 0; i < 6; i++) {
    g.fillStyle = colors[i];
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, r, (i * Math.PI) / 3, ((i + 1) * Math.PI) / 3);
    g.closePath();
    g.fill();
  }

  const core = g.createRadialGradient(cx - 4, cy - 5, 1, cx, cy, r * 0.96);
  core.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  core.addColorStop(0.45, 'rgba(255, 255, 255, 0.32)');
  core.addColorStop(1, 'rgba(10, 14, 30, 0.25)');
  g.fillStyle = core;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();

  g.strokeStyle = '#fff9d6';
  g.lineWidth = 2.4;
  g.beginPath();
  g.arc(cx, cy, r - 1, 0, Math.PI * 2);
  g.stroke();

  g.save();
  g.translate(cx, cy);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 2.2;
  drawGlyph(g, 'star', r * 0.48);
  g.restore();
  return c;
}

function buildLaserOrb() {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const g = c.getContext('2d');
  const cx = HALF;
  const cy = HALF;
  const r = CELL_R - 1;

  const halo = g.createRadialGradient(cx, cy, r * 0.2, cx, cy, r + 6);
  halo.addColorStop(0, 'rgba(84, 240, 255, 0.85)');
  halo.addColorStop(1, 'rgba(20, 170, 220, 0)');
  g.fillStyle = halo;
  g.beginPath();
  g.arc(cx, cy, r + 6, 0, Math.PI * 2);
  g.fill();

  const body = g.createRadialGradient(cx, cy, 1, cx, cy, r);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.35, '#59f2ff');
  body.addColorStop(0.85, '#095f91');
  body.addColorStop(1, '#042a4a');
  g.fillStyle = body;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();

  g.strokeStyle = '#d4fdff';
  g.lineWidth = 2.2;
  g.beginPath();
  g.arc(cx, cy, r - 1, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(cx, cy - r * 0.65);
  g.lineTo(cx, cy + r * 0.65);
  g.moveTo(cx - r * 0.65, cy);
  g.lineTo(cx + r * 0.65, cy);
  g.stroke();
  return c;
}

function buildStoneOrb() {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const g = c.getContext('2d');
  const cx = HALF;
  const cy = HALF;
  const r = CELL_R - 1;

  const body = g.createRadialGradient(cx - 6, cy - 7, 2, cx, cy, r);
  body.addColorStop(0, '#d0d7e2');
  body.addColorStop(0.45, '#6e7788');
  body.addColorStop(0.9, '#313745');
  body.addColorStop(1, '#1d212b');
  g.fillStyle = body;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();

  // Inner brass-riveted iron ring.
  g.strokeStyle = '#c89b54';
  g.lineWidth = 2.6;
  g.beginPath();
  g.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
  g.stroke();

  g.strokeStyle = '#3f4756';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(cx, cy, r * 0.56, 0, Math.PI * 2);
  g.stroke();

  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    g.fillStyle = '#e7be76';
    g.beginPath();
    g.arc(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72, 2.2, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

function buildCrownOrb() {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const g = c.getContext('2d');
  const cx = HALF;
  const cy = HALF;
  const r = CELL_R - 1;

  const halo = g.createRadialGradient(cx, cy, r * 0.3, cx, cy, r + 7);
  halo.addColorStop(0, 'rgba(255, 224, 96, 0.85)');
  halo.addColorStop(1, 'rgba(255, 190, 40, 0)');
  g.fillStyle = halo;
  g.beginPath();
  g.arc(cx, cy, r + 7, 0, Math.PI * 2);
  g.fill();

  const body = g.createRadialGradient(cx - 5, cy - 6, 2, cx, cy, r);
  body.addColorStop(0, '#fffce0');
  body.addColorStop(0.4, '#ffd447');
  body.addColorStop(0.85, '#b87600');
  body.addColorStop(1, '#663c00');
  g.fillStyle = body;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();

  g.strokeStyle = '#fff3b8';
  g.lineWidth = 2.4;
  g.beginPath();
  g.arc(cx, cy, r - 1.2, 0, Math.PI * 2);
  g.stroke();

  // Crisp crown silhouette.
  g.fillStyle = '#fff8cf';
  g.strokeStyle = '#7a4900';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(cx - 10, cy + 7);
  g.lineTo(cx - 11, cy - 5);
  g.lineTo(cx - 4, cy + 1);
  g.lineTo(cx, cy - 9);
  g.lineTo(cx + 4, cy + 1);
  g.lineTo(cx + 11, cy - 5);
  g.lineTo(cx + 10, cy + 7);
  g.closePath();
  g.fill();
  g.stroke();
  return c;
}

function buildVolatileOverlay() {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const g = c.getContext('2d');
  const cx = HALF;
  const cy = HALF;
  const r = CELL_R - 1;

  g.strokeStyle = '#ff9a38';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(cx, cy, r + 1.5, 0, Math.PI * 2);
  g.stroke();

  g.strokeStyle = '#fff0b3';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(cx - 9, cy - 10);
  g.lineTo(cx - 2, cy - 2);
  g.lineTo(cx - 6, cy + 9);
  g.moveTo(cx - 2, cy - 2);
  g.lineTo(cx + 9, cy + 4);
  g.stroke();

  // Corner hazard studs.
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * 0.25 + (i * Math.PI) / 2;
    g.fillStyle = '#ff6b26';
    g.strokeStyle = '#fff1c2';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(cx + Math.cos(a) * (r - 1), cy + Math.sin(a) * (r - 1), 3.4, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  return c;
}

function buildFrostOverlay(intact) {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const g = c.getContext('2d');
  const cx = HALF;
  const cy = HALF;
  const r = CELL_R + 0.5;

  g.strokeStyle = intact ? '#c8f6ff' : '#9ee5ff';
  g.fillStyle = intact ? 'rgba(155, 232, 255, 0.34)' : 'rgba(155, 232, 255, 0.16)';
  g.lineWidth = 2.4;
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI * 0.5 + (i * Math.PI) / 3;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();
  g.stroke();

  g.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(cx - 12, cy - 8);
  g.lineTo(cx - 2, cy - 2);
  g.lineTo(cx + 8, cy - 11);
  if (!intact) {
    g.moveTo(cx - 2, cy - 2);
    g.lineTo(cx + 1, cy + 12);
  }
  g.stroke();
  return c;
}

function buildPrismNodeOverlay() {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const g = c.getContext('2d');
  const cx = HALF;
  const cy = HALF;
  const r = CELL_R + 1.5;

  const grad = g.createConicGradient(0, cx, cy);
  grad.addColorStop(0, '#ff5f7e');
  grad.addColorStop(0.25, '#ffd447');
  grad.addColorStop(0.5, '#24df90');
  grad.addColorStop(0.75, '#46baff');
  grad.addColorStop(1, '#ff5f7e');
  g.strokeStyle = grad;
  g.lineWidth = 3.2;
  g.beginPath();
  g.arc(cx, cy, r - 1, 0, Math.PI * 2);
  g.stroke();
  return c;
}

/** Build the layered twilight-cerulean observatory sky, distant horizon glow, and subtle stars. */
function buildBackdropLayer() {
  const c = makeCanvas(VIEW_W, VIEW_H);
  const g = c.getContext('2d');
  const rng = createRng(9000);

  // Base gradient: deep cerulean-teal zenith -> slate indigo -> warm amber horizon.
  const sky = g.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#091827');
  sky.addColorStop(0.45, '#12293e');
  sky.addColorStop(0.78, '#1b3145');
  sky.addColorStop(1, '#2f2928');
  g.fillStyle = sky;
  g.fillRect(0, 0, VIEW_W, VIEW_H);

  // Warm solar-eclipse glow behind the observatory dome center.
  const sunGlow = g.createRadialGradient(VIEW_W * 0.5, VIEW_H * 0.52, 40, VIEW_W * 0.5, VIEW_H * 0.52, 540);
  sunGlow.addColorStop(0, 'rgba(255, 198, 112, 0.22)');
  sunGlow.addColorStop(0.42, 'rgba(72, 160, 200, 0.14)');
  sunGlow.addColorStop(1, 'rgba(9, 24, 39, 0)');
  g.fillStyle = sunGlow;
  g.fillRect(0, 0, VIEW_W, VIEW_H);

  // Soft diagonal volumetric skylight shafts from top corners.
  const shaft = (x0, x1, alpha) => {
    const sg = g.createLinearGradient(x0, 0, x1, VIEW_H);
    sg.addColorStop(0, `rgba(255, 224, 154, ${alpha})`);
    sg.addColorStop(0.6, `rgba(116, 198, 232, ${alpha * 0.45})`);
    sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = sg;
    g.beginPath();
    g.moveTo(x0 - 80, 0);
    g.lineTo(x0 + 80, 0);
    g.lineTo(x1 + 180, VIEW_H);
    g.lineTo(x1 - 120, VIEW_H);
    g.closePath();
    g.fill();
  };
  shaft(160, 420, 0.075);
  shaft(1120, 860, 0.065);

  // Layered cloud silhouettes near the horizon.
  g.fillStyle = 'rgba(22, 34, 48, 0.58)';
  g.beginPath();
  g.moveTo(0, VIEW_H);
  for (let x = 0; x <= VIEW_W; x += 32) {
    const h = 585 + Math.sin(x * 0.008) * 32 + Math.cos(x * 0.019) * 18;
    g.lineTo(x, h);
  }
  g.lineTo(VIEW_W, VIEW_H);
  g.closePath();
  g.fill();

  g.fillStyle = 'rgba(13, 21, 32, 0.72)';
  g.beginPath();
  g.moveTo(0, VIEW_H);
  for (let x = 0; x <= VIEW_W; x += 28) {
    const h = 636 + Math.sin(x * 0.011 + 1.4) * 24 + Math.cos(x * 0.025) * 12;
    g.lineTo(x, h);
  }
  g.lineTo(VIEW_W, VIEW_H);
  g.closePath();
  g.fill();

  // Architectural observatory wing arches framing the chamber.
  g.strokeStyle = 'rgba(232, 189, 108, 0.14)';
  g.lineWidth = 2;
  for (let r = 340; r <= 620; r += 90) {
    g.beginPath();
    g.arc(VIEW_W * 0.5, VIEW_H * 0.54, r, 0, Math.PI * 2);
    g.stroke();
  }

  // Crisp stars and warm bokeh dust specks.
  for (let i = 0; i < 150; i++) {
    const x = rng.range(0, VIEW_W);
    const y = rng.range(0, VIEW_H * 0.85);
    const rad = rng.range(0.7, 2.2);
    const warm = rng.next() < 0.35;
    g.fillStyle = warm
      ? `rgba(255, 224, 152, ${rng.range(0.25, 0.7)})`
      : `rgba(210, 238, 255, ${rng.range(0.2, 0.62)})`;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  }

  // Subtle corner vignette for strong figure-ground focus on the brass chamber.
  const vig = g.createRadialGradient(VIEW_W * 0.5, VIEW_H * 0.5, 320, VIEW_W * 0.5, VIEW_H * 0.5, 760);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(3, 8, 16, 0.52)');
  g.fillStyle = vig;
  g.fillRect(0, 0, VIEW_W, VIEW_H);

  return c;
}

function shadeHex(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
  const gg = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
  return `rgb(${r},${gg},${b})`;
}

function hexAlpha(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
