// Multi-layer 2D Canvas chamber renderer for HELIOS 9000 v2.
// Draws alabaster hall, rotating astrolabe, sapphire stained-glass chamber, multi-bounce aim sight,
// translucent ghost preview orb, Boss health bar, catch buckets, turret, FX, and HUD wings.

import {
  BUCKET_H,
  BUCKET_Y,
  CANNON_SWAP_X,
  CANNON_SWAP_Y,
  CANNON_X,
  CANNON_Y,
  CELL_BOSS,
  CELL_CROWN,
  CELL_DY,
  CELL_FROST,
  CELL_PRISM,
  CELL_R,
  CELL_STONE,
  CELL_VOLATILE,
  CHAMBER_BOTTOM,
  CHAMBER_H,
  CHAMBER_W,
  CHAMBER_X,
  CHAMBER_Y,
  DANGER_Y,
  MAX_ROWS,
  ORB_COLORS,
  SCORE,
  SPECIAL_MAX,
  SPECIALS,
  VIEW_H,
  VIEW_W,
} from '../core/config.js';
import { cellToWorld, rowCols } from '../core/grid.js';
import { getBucketMultipliers } from '../core/physics.js';
import { SCREEN_PLAY, SCREEN_TITLE } from '../core/world.js';
import { drawLeftWing, drawRightWing } from '../ui/hud.js';
import { drawScreenOverlay } from '../ui/screens.js';
import { computeShakeOffset } from './feel.js';

export function renderFrame(ctx, world, sprites) {
  const hitboxes = [];
  ctx.save();

  const shake = computeShakeOffset(world.feel, world.time);
  if (shake.x || shake.y) ctx.translate(shake.x, shake.y);

  // Layer 0: Warm alabaster-ivory observatory hall.
  ctx.drawImage(sprites.backdrop, 0, 0);

  // Layer 1: Slowly rotating golden astrolabe rings behind the sapphire chamber.
  drawAstrolabe(ctx, world.time, world.overdriveTimer > 0);

  // Layer 2: Deep sapphire stained-glass chamber interior.
  drawChamberBack(ctx, world);

  // Layer 3: Clipped playfield layers.
  ctx.save();
  roundRectPath(ctx, CHAMBER_X, CHAMBER_Y, CHAMBER_W, CHAMBER_H, 16);
  ctx.clip();

  drawAimAndPreviews(ctx, world, sprites);
  drawCanopyOrbs(ctx, world, sprites);
  drawFallingDrops(ctx, world, sprites);
  drawActiveShot(ctx, world, sprites);
  drawLaserBeams(ctx, world.fx);
  drawParticles(ctx, world.fx);
  drawCeilingPress(ctx, world);
  drawBossBar(ctx, world);
  drawDangerLine(ctx, world);
  drawBuckets(ctx, world);
  drawStageBanner(ctx, world);
  ctx.restore();

  // Layer 4: Sculpted antique brass frame, bounce LEDs, turret, and popups.
  drawChamberFrame(ctx, world);
  drawCannonTurret(ctx, world, sprites, hitboxes);
  drawPopups(ctx, world.fx);

  // Layer 5: Warm parchment-ivory instrument wings.
  if (world.screen !== SCREEN_TITLE) {
    drawLeftWing(ctx, world);
    drawRightWing(ctx, world, hitboxes);
  }

  if (world.feel.flashAlpha > 0.005) {
    ctx.fillStyle = hexWithAlpha(world.feel.flashColor, world.feel.flashAlpha);
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  ctx.restore();

  if (world.screen !== SCREEN_PLAY) {
    drawScreenOverlay(ctx, world, sprites, hitboxes);
  }
  return hitboxes;
}

function drawAstrolabe(ctx, time, overdrive) {
  ctx.save();
  ctx.translate(VIEW_W * 0.5, VIEW_H * 0.52);
  ctx.rotate(time * 0.04);
  ctx.strokeStyle = overdrive ? 'rgba(218, 148, 22, 0.52)' : 'rgba(166, 118, 42, 0.28)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, 0, 342, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    const len = i % 3 === 0 ? 16 : 8;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * 342, Math.sin(a) * 342); ctx.lineTo(Math.cos(a) * (342 - len), Math.sin(a) * (342 - len)); ctx.stroke();
  }
  ctx.restore();
}

function drawChamberBack(ctx, world) {
  ctx.save();
  // Drop shadow separating the deep sapphire chamber from the sunlit alabaster hall.
  ctx.fillStyle = 'rgba(72, 48, 18, 0.26)';
  roundRectPath(ctx, CHAMBER_X - 6, CHAMBER_Y - 2, CHAMBER_W + 16, CHAMBER_H + 16, 22);
  ctx.fill();

  roundRectPath(ctx, CHAMBER_X, CHAMBER_Y, CHAMBER_W, CHAMBER_H, 16);
  const bg = ctx.createLinearGradient(CHAMBER_X, CHAMBER_Y, CHAMBER_X, CHAMBER_BOTTOM);
  if (world.overdriveTimer > 0) {
    bg.addColorStop(0, '#2a2414'); bg.addColorStop(0.55, '#192f46'); bg.addColorStop(1, '#322614');
  } else if (world.cryoShotsLeft > 0) {
    bg.addColorStop(0, '#0f3654'); bg.addColorStop(1, '#092033');
  } else {
    bg.addColorStop(0, '#0e243a'); bg.addColorStop(0.58, '#153450'); bg.addColorStop(1, '#262936');
  }
  ctx.fillStyle = bg; ctx.fill();

  // Stained-glass rose window geometry inside the chamber backdrop.
  ctx.save();
  ctx.translate(CANNON_X, CHAMBER_Y + 250);
  ctx.strokeStyle = 'rgba(232, 198, 128, 0.08)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, 0, 210, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 145, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 260, Math.sin(a) * 260); ctx.stroke();
  }
  ctx.restore();

  // Soft hex honeycomb slot blueprint.
  ctx.strokeStyle = world.cryoShotsLeft > 0 ? 'rgba(140,232,255,0.12)' : 'rgba(220,190,130,0.06)';
  ctx.lineWidth = 1;
  for (let r = 0; r < MAX_ROWS - 3; r++) {
    const py = world.ceilingY + CELL_R + r * CELL_DY;
    if (py > DANGER_Y + 8) break;
    for (let c = 0; c < rowCols(r); c++) {
      const p = cellToWorld(r, c, world.ceilingY);
      ctx.beginPath(); ctx.arc(p.x, p.y, CELL_R - 4, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawAimAndPreviews(ctx, world, sprites) {
  if (world.screen !== SCREEN_PLAY || world.shot || !world.aimCache) return;
  if (world.fx.beams.some((b) => b.life > 0.16)) return;

  if (world.aimCache.mode === 'laser') {
    const laser = world.aimCache.laser;
    ctx.save();
    ctx.strokeStyle = 'rgba(94, 244, 255, 0.78)';
    ctx.lineWidth = 4; ctx.setLineDash([12, 8]); ctx.lineDashOffset = -world.time * 90;
    ctx.beginPath();
    laser.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke(); ctx.setLineDash([]);
    for (const h of laser.hitCells) {
      ctx.strokeStyle = '#d4fdff'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(h.x, h.y, CELL_R + 3, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    return;
  }

  const path = world.aimCache.path;
  const activeHex = world.equippedSpecial ? SPECIALS[world.equippedSpecial].glow : ORB_COLORS[world.currentColor].light;
  const mainHex = world.equippedSpecial ? SPECIALS[world.equippedSpecial].color : ORB_COLORS[world.currentColor].main;

  ctx.save();
  ctx.strokeStyle = hexWithAlpha(mainHex, 0.3);
  ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath();
  path.segments.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();

  ctx.strokeStyle = activeHex;
  ctx.lineWidth = 3.2; ctx.setLineDash([6, 10]); ctx.lineDashOffset = -world.time * 68;
  ctx.beginPath();
  path.segments.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke(); ctx.setLineDash([]);

  // Illuminated wall bounce pivot stars.
  for (const bp of path.bouncePoints) {
    const r = 11 + Math.sin(world.time * 10 + bp.index) * 2;
    ctx.strokeStyle = '#ffe58f'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(bp.x, bp.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff9df';
    ctx.beginPath(); ctx.arc(bp.x, bp.y, 4.5, 0, Math.PI * 2); ctx.fill();
  }

  // Translucent ghost preview orb at snap slot + live bank-shot payoff pill!
  if (path.snap) {
    ctx.globalAlpha = 0.56;
    const ghost = world.equippedSpecial === 'bomb'
      ? sprites.specials.bomb
      : world.equippedSpecial === 'prism'
        ? sprites.specials.prism
        : sprites.colorOrbs[world.currentColor];
    ctx.drawImage(ghost, path.snap.x - sprites.half, path.snap.y - sprites.half, sprites.size, sprites.size);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#fff5cf'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(path.snap.x, path.snap.y, CELL_R - 1, 0, Math.PI * 2); ctx.stroke();

    if (world.equippedSpecial === 'bomb') {
      ctx.setLineDash([8, 6]); ctx.strokeStyle = '#ff9d4a';
      ctx.beginPath(); ctx.arc(path.snap.x, path.snap.y, SPECIALS.bomb.blastRadius, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (path.bounces > 0 || path.previewKeys.length > 0) {
      const dropN = path.previewDropKeys.length;
      const popN = path.previewKeys.length + (path.previewKeys.length > 0 ? 1 : 0);
      const est = popN > 0 ? Math.round((popN * SCORE.popBase + dropN * SCORE.dropBase * 2) * (1 + path.bounces * 0.75 * world.mods.bankBonusScale)) : 0;
      const label = path.bounces > 0
        ? (dropN > 0 ? `BANK ×${path.bounces} → DROP ×${dropN} +${est}` : popN > 0 ? `BANK ×${path.bounces} → POP ×${popN} +${est}` : `BANK ×${path.bounces}`)
        : (dropN > 0 ? `DROP ×${dropN} +${est}` : `POP ×${popN}`);
      const py = Math.min(DANGER_Y - 22, path.snap.y + 38);
      const px = Math.max(CHAMBER_X + 94, Math.min(CHAMBER_X + CHAMBER_W - 94, path.snap.x));
      ctx.font = '800 11px "Bahnschrift", "Segoe UI", sans-serif';
      const tw = ctx.measureText(label).width;
      roundRectPath(ctx, px - tw * 0.5 - 10, py - 11, tw + 20, 22, 11);
      ctx.fillStyle = path.bounces > 0 ? 'rgba(66, 36, 8, 0.92)' : 'rgba(8, 28, 46, 0.9)';
      ctx.fill();
      ctx.strokeStyle = path.bounces > 0 ? '#ffd870' : '#7eeeff';
      ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = path.bounces > 0 ? '#fff0b8' : '#cef7ff';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, px, py + 1);
      ctx.textBaseline = 'alphabetic';
    }
  }

  for (const k of path.previewKeys) {
    const cell = world.grid.get(k); if (!cell) continue;
    const p = cellToWorld(cell.row, cell.col, world.ceilingY);
    ctx.strokeStyle = '#fff5b8'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, CELL_R + 2, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(118,232,255,0.92)'; ctx.lineWidth = 2.4;
  for (const k of path.previewDropKeys) {
    const cell = world.grid.get(k); if (!cell) continue;
    const p = cellToWorld(cell.row, cell.col, world.ceilingY);
    ctx.beginPath(); ctx.arc(p.x, p.y, CELL_R + 2.5, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}

function drawCanopyOrbs(ctx, world, sprites) {
  const half = sprites.half, size = sprites.size;
  for (const cell of world.grid.values()) {
    const pos = cellToWorld(cell.row, cell.col, world.ceilingY);
    ctx.save();
    ctx.translate(pos.x + cell.rippleX, pos.y + cell.rippleY);
    if (cell.spawnScale !== 1) ctx.scale(cell.spawnScale, cell.spawnScale);

    if (cell.type === CELL_STONE) {
      ctx.drawImage(sprites.specials.stone, -half, -half, size, size);
    } else if (cell.type === CELL_CROWN) {
      const s = 1 + Math.sin(world.time * 5 + cell.col) * 0.045;
      ctx.scale(s, s);
      ctx.drawImage(sprites.specials.crown, -half, -half, size, size);
    } else if (cell.type === CELL_BOSS) {
      const s = 1 + Math.sin(world.time * 6 + cell.col) * 0.055;
      ctx.scale(s, s);
      ctx.drawImage(cell.hp >= 2 ? sprites.specials.bossIntact : sprites.specials.bossCracked, -half, -half, size, size);
    } else {
      ctx.drawImage(sprites.colorOrbs[Math.max(0, cell.color % sprites.colorOrbs.length)], -half, -half, size, size);
      if (cell.type === CELL_FROST) ctx.drawImage(cell.hp >= 2 ? sprites.specials.frostFull : sprites.specials.frostCracked, -half, -half, size, size);
      else if (cell.type === CELL_VOLATILE) {
        ctx.drawImage(sprites.specials.volatile, -half, -half, size, size);
        if (cell.heat >= 1) {
          ctx.fillStyle = `rgba(255,84,32,${0.32 + 0.25 * Math.sin(world.time * 18)})`;
          ctx.beginPath(); ctx.arc(0, 0, CELL_R, 0, Math.PI * 2); ctx.fill();
        }
      } else if (cell.type === CELL_PRISM) {
        ctx.rotate(world.time * 1.1 + cell.row);
        ctx.drawImage(sprites.specials.prismNode, -half, -half, size, size);
      }
    }
    ctx.restore();
  }
}

function drawFallingDrops(ctx, world, sprites) {
  for (const d of world.drops) {
    ctx.strokeStyle = hexWithAlpha(d.tint, 0.42);
    ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.vx * 0.04, d.y - d.vy * 0.04); ctx.stroke();
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot);
    const img = d.type === CELL_STONE ? sprites.specials.stone
      : d.type === CELL_CROWN ? sprites.specials.crown
      : d.type === CELL_BOSS ? sprites.specials.bossCracked
      : sprites.colorOrbs[Math.max(0, d.color % sprites.colorOrbs.length)];
    ctx.drawImage(img, -sprites.half, -sprites.half, sprites.size, sprites.size);
    ctx.restore();
  }
}

function drawActiveShot(ctx, world, sprites) {
  const shot = world.shot; if (!shot) return;
  const tint = shot.special ? SPECIALS[shot.special].color : ORB_COLORS[shot.color].rim;
  for (let i = 1; i < shot.trail.length; i++) {
    const t = i / shot.trail.length;
    ctx.strokeStyle = hexWithAlpha(tint, t * 0.62);
    ctx.lineWidth = 4 + t * 24; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(shot.trail[i - 1].x, shot.trail[i - 1].y); ctx.lineTo(shot.trail[i].x, shot.trail[i].y); ctx.stroke();
  }
  ctx.save(); ctx.translate(shot.x, shot.y);
  const sq = shot.squash || 0; ctx.scale(1 - sq * 0.4, 1 + sq * 0.35);
  const img = shot.special === 'bomb' ? sprites.specials.bomb : shot.special === 'prism' ? sprites.specials.prism : sprites.colorOrbs[shot.color];
  ctx.drawImage(img, -sprites.half, -sprites.half, sprites.size, sprites.size);
  ctx.restore();
}

function drawLaserBeams(ctx, fx) {
  for (const b of fx.beams) {
    const a = b.life / b.maxLife;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = hexWithAlpha(b.color, a * 0.48); ctx.lineWidth = 26 * a + 4;
    ctx.beginPath(); b.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y))); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 8 * a + 2; ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(ctx, fx) {
  for (const r of fx.rings) {
    const t = r.life / r.maxLife;
    ctx.save(); ctx.strokeStyle = hexWithAlpha(r.color, t * 0.9); ctx.lineWidth = r.lineWidth * t + 1;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  for (const p of fx.shards) {
    const t = Math.max(0, p.life / p.maxLife);
    ctx.save(); ctx.globalAlpha = Math.min(1, t * 1.4); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    if (p.shape === 'shard') {
      ctx.beginPath(); ctx.moveTo(0, -p.size); ctx.lineTo(p.size * 0.75, p.size * 0.65); ctx.lineTo(-p.size * 0.6, p.size * 0.45); ctx.closePath(); ctx.fill();
    } else if (p.shape === 'spark') ctx.fillRect(-p.size, -p.size * 0.35, p.size * 2, p.size * 0.7);
    else { ctx.beginPath(); ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
}

function drawCeilingPress(ctx, world) {
  const barY = world.ceilingY;
  for (const px of [CHAMBER_X + 68, CHAMBER_X + CHAMBER_W * 0.5, CHAMBER_X + CHAMBER_W - 68]) {
    const g = ctx.createLinearGradient(px - 10, 0, px + 10, 0);
    g.addColorStop(0, '#5c411f'); g.addColorStop(0.45, '#f0cc7e'); g.addColorStop(1, '#4c3416');
    ctx.fillStyle = g; ctx.fillRect(px - 9, CHAMBER_Y, 18, Math.max(0, barY - CHAMBER_Y));
  }
  const beam = ctx.createLinearGradient(0, barY - 18, 0, barY);
  beam.addColorStop(0, world.cryoShotsLeft > 0 ? '#7adcf7' : '#e7be70');
  beam.addColorStop(0.55, world.cryoShotsLeft > 0 ? '#277fa8' : '#9c6e2f');
  beam.addColorStop(1, world.cryoShotsLeft > 0 ? '#113f5c' : '#4a3113');
  ctx.fillStyle = beam; ctx.fillRect(CHAMBER_X, barY - 18, CHAMBER_W, 18);
  ctx.fillStyle = world.cryoShotsLeft > 0 ? '#dff8ff' : '#fff0be';
  for (let x = CHAMBER_X + 24; x < CHAMBER_X + CHAMBER_W - 12; x += 44) {
    ctx.beginPath(); ctx.arc(x, barY - 9, 2.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBossBar(ctx, world) {
  if (!world.stageInfo?.boss || world.screen !== SCREEN_PLAY) return;
  const bw = 360, bx = CANNON_X - bw * 0.5, by = CHAMBER_Y + 4;
  roundRectPath(ctx, bx, by, bw, 22, 11);
  ctx.fillStyle = 'rgba(22, 10, 8, 0.88)'; ctx.fill();
  ctx.strokeStyle = '#ffbe55'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#ffe59c'; ctx.font = '800 11px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(`BOSS: ${world.stageInfo.boss.name}  ·  SEALS ${world.bossSealsLeft}/${world.bossSealsTotal}`, CANNON_X, by + 11.5);
  ctx.textBaseline = 'alphabetic';
}

function drawDangerLine(ctx, world) {
  const d = world.dangerLevel;
  const pulse = 0.45 + 0.55 * Math.sin(world.time * (4 + d * 8));
  ctx.save();
  ctx.strokeStyle = `rgba(255, 88, 102, ${0.26 + d * 0.56 * pulse})`;
  ctx.lineWidth = d > 0.5 ? 2.8 : 1.8; ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.moveTo(CHAMBER_X + 10, DANGER_Y); ctx.lineTo(CHAMBER_X + CHAMBER_W - 10, DANGER_Y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = `rgba(255, 165, 175, ${0.46 + d * 0.48})`;
  ctx.font = '700 10px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'right'; ctx.fillText('DANGER HORIZON', CHAMBER_X + CHAMBER_W - 14, DANGER_Y - 6);
  ctx.restore();
}

function drawBuckets(ctx, world) {
  const mults = getBucketMultipliers(world.mods.gildedBuckets);
  const bw = CHAMBER_W / mults.length;
  for (let i = 0; i < mults.length; i++) {
    const m = mults[i];
    const x = CHAMBER_X + i * bw;
    const isJack = m >= 5;
    const bg = ctx.createLinearGradient(x, BUCKET_Y, x, CHAMBER_BOTTOM);
    bg.addColorStop(0, world.bucketFlash[i] > 0 ? 'rgba(255,224,128,0.62)' : isJack ? 'rgba(255,194,62,0.34)' : 'rgba(24,48,70,0.68)');
    bg.addColorStop(1, isJack ? 'rgba(130,80,12,0.88)' : 'rgba(12,22,34,0.92)');
    ctx.fillStyle = bg; ctx.fillRect(x, BUCKET_Y, bw, BUCKET_H);
    ctx.fillStyle = isJack ? '#ffd976' : '#c69a50'; ctx.fillRect(x, BUCKET_Y - 2, 3, BUCKET_H + 2);
    ctx.fillStyle = isJack ? '#fff3b8' : m >= 3 ? '#ffd878' : '#b8d7e8';
    ctx.font = `${isJack ? 800 : 700} ${isJack ? 18 : 14}px "Bahnschrift", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`×${m}`, x + bw * 0.5, BUCKET_Y + BUCKET_H * 0.54);
  }
}

function drawStageBanner(ctx, world) {
  if (world.lastBannerTimer <= 0 || !world.lastBanner || world.screen !== SCREEN_PLAY) return;
  ctx.save(); ctx.globalAlpha = Math.min(1, world.lastBannerTimer * 1.4);
  roundRectPath(ctx, CANNON_X - 190, CHAMBER_Y + 60, 380, 40, 20);
  ctx.fillStyle = 'rgba(10,22,36,0.86)'; ctx.fill();
  ctx.strokeStyle = world.stageInfo?.boss ? '#ff8b4a' : '#f0c872'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = '#ffebb0'; ctx.font = '700 14px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(world.lastBanner, CANNON_X, CHAMBER_Y + 80);
  ctx.restore();
}

function drawChamberFrame(ctx, world) {
  for (const wf of world.fx.wallFlashes) {
    const x = wf.wall === 'left' ? CHAMBER_X : CHAMBER_X + CHAMBER_W;
    const grad = ctx.createRadialGradient(x, wf.y, 4, x, wf.y, 92);
    grad.addColorStop(0, hexWithAlpha(wf.color, (wf.life / wf.maxLife) * 0.92));
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(x, wf.y, 92, 0, Math.PI * 2); ctx.fill();
  }
  const brass = ctx.createLinearGradient(CHAMBER_X, CHAMBER_Y, CHAMBER_X + CHAMBER_W, CHAMBER_BOTTOM);
  brass.addColorStop(0, world.overdriveTimer > 0 ? '#ffe88c' : '#d6a44e');
  brass.addColorStop(0.5, world.cryoShotsLeft > 0 ? '#50bfe0' : '#85581e');
  brass.addColorStop(1, '#5b3912');
  ctx.strokeStyle = brass; ctx.lineWidth = 7;
  roundRectPath(ctx, CHAMBER_X, CHAMBER_Y, CHAMBER_W, CHAMBER_H, 16); ctx.stroke();
  if (world.screen === SCREEN_PLAY && world.aimCache?.mode === 'ball') {
    for (const bp of world.aimCache.path.bouncePoints) {
      const x = bp.wall === 'left' ? CHAMBER_X : CHAMBER_X + CHAMBER_W;
      ctx.fillStyle = '#ffe590'; ctx.fillRect(x - 3, bp.y - 16, 6, 32);
    }
  }
}

function drawCannonTurret(ctx, world, sprites, hitboxes) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(CANNON_X, CANNON_Y, 52, Math.PI, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = world.overdriveTimer > 0 ? '#ffe578' : '#4ee8ff'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(CANNON_X, CANNON_Y, 52, Math.PI, Math.PI + Math.PI * (world.specialCharge / SPECIAL_MAX)); ctx.stroke();

  const capW = world.pressMax * 14 + 14;
  roundRectPath(ctx, CANNON_X - capW * 0.5, CANNON_Y + 34, capW, 16, 8);
  ctx.fillStyle = 'rgba(8,18,30,0.9)'; ctx.fill();
  ctx.strokeStyle = world.cryoShotsLeft > 0 ? 'rgba(115,226,255,0.75)' : 'rgba(231,190,112,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
  const sx = CANNON_X - ((world.pressMax - 1) * 14) * 0.5;
  for (let i = 0; i < world.pressMax; i++) {
    ctx.fillStyle = world.cryoShotsLeft > 0 ? '#73e2ff' : i < world.pressCountdown ? (world.pressCountdown <= 2 ? '#ff6270' : '#f4cf7c') : 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.arc(sx + i * 14, CANNON_Y + 42, 4, 0, Math.PI * 2); ctx.fill();
  }

  ctx.save(); ctx.translate(CANNON_X, CANNON_Y); ctx.rotate(world.aimAngle + Math.PI * 0.5);
  const rec = world.feel.recoil * 9;
  const barrel = ctx.createLinearGradient(-16, 0, 16, 0);
  barrel.addColorStop(0, '#5e421c'); barrel.addColorStop(0.5, '#f4d386'); barrel.addColorStop(1, '#5e421c');
  ctx.fillStyle = barrel; roundRectPath(ctx, -14, -58 + rec, 28, 48, 8); ctx.fill();
  ctx.strokeStyle = '#fff0c2'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = world.equippedSpecial ? SPECIALS[world.equippedSpecial].color : ORB_COLORS[world.currentColor].main;
  ctx.fillRect(-10, -56 + rec, 20, 6);
  ctx.restore();

  ctx.fillStyle = '#241b12'; ctx.strokeStyle = '#e7be70'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(CANNON_X, CANNON_Y, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (!world.shot) {
    const img = world.equippedSpecial === 'bomb' ? sprites.specials.bomb : world.equippedSpecial === 'prism' ? sprites.specials.prism : world.equippedSpecial === 'laser' ? sprites.specials.laser : sprites.colorOrbs[world.currentColor];
    ctx.drawImage(img, CANNON_X - sprites.half, CANNON_Y - sprites.half, sprites.size, sprites.size);
  }

  ctx.fillStyle = 'rgba(12,24,38,0.88)'; ctx.strokeStyle = '#c89b50'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(CANNON_SWAP_X, CANNON_SWAP_Y, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.drawImage(sprites.colorOrbs[world.nextColor], CANNON_SWAP_X - 23, CANNON_SWAP_Y - 23, 46, 46);
  ctx.fillStyle = '#ffe9ad'; ctx.font = '700 9px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('NEXT [Q]', CANNON_SWAP_X, CANNON_SWAP_Y + 36);
  if (world.screen === SCREEN_PLAY) hitboxes.push({ id: 'swap', x: CANNON_SWAP_X - 30, y: CANNON_SWAP_Y - 30, w: 60, h: 68 });
  ctx.restore();
}

function drawPopups(ctx, fx) {
  for (const pop of fx.popups) {
    const t = Math.max(0, pop.life / pop.maxLife);
    ctx.save(); ctx.globalAlpha = Math.min(1, t * 2.3);
    ctx.font = `800 ${pop.size}px "Bahnschrift", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (pop.banner) {
      const tw = ctx.measureText(pop.text).width;
      roundRectPath(ctx, pop.x - tw * 0.5 - 16, pop.y - 16, tw + 32, 32, 16);
      ctx.fillStyle = 'rgba(10, 20, 32, 0.90)'; ctx.fill();
      ctx.strokeStyle = pop.color; ctx.lineWidth = 1.8; ctx.stroke();
    } else {
      ctx.lineWidth = 4.5; ctx.strokeStyle = 'rgba(6, 12, 22, 0.92)'; ctx.strokeText(pop.text, pop.x, pop.y);
    }
    ctx.fillStyle = pop.color; ctx.fillText(pop.text, pop.x, pop.y + 1);
    ctx.restore();
  }
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y); ctx.lineTo(x + w - rad, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad); ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad); ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function hexWithAlpha(hex, a) {
  if (!hex || hex[0] !== '#') return `rgba(255,255,255,${a})`;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
