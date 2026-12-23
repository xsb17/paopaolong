// Multi-layer 2D Canvas renderer for HELIOS 9000.
// Draws rotating brass astrolabe backdrop, glass chamber, hex canopy, reflective bounce rails,
// multi-bounce predictive aim sight, catch buckets, cannon turret, FX, and diegetic HUD wings.

import { isMuted } from './audio.js';
import {
  BUCKET_H,
  BUCKET_MULTIPLIERS,
  BUCKET_Y,
  CANNON_SWAP_X,
  CANNON_SWAP_Y,
  CANNON_X,
  CANNON_Y,
  CELL_CROWN,
  CELL_DX,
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
  COLS,
  DANGER_Y,
  GAME_TITLE,
  MAX_ROWS,
  ORB_COLORS,
  OVERDRIVE_MAX,
  SPECIAL_MAX,
  SPECIAL_ORDER,
  SPECIALS,
  VIEW_H,
  VIEW_W,
} from './config.js';
import { cellKey, cellToWorld, countRemovableOrbs, rowCols } from './grid.js';
import { TOTAL_CAMPAIGN_STAGES } from './levels.js';
import { drawScreenOverlay } from './screens.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './world.js';

export function renderFrame(ctx, world, sprites) {
  const hitboxes = [];
  ctx.save();

  // Apply micro-screen shake on explosions and massive avalanches.
  if (world.fx.shakeTime > 0 && world.fx.shakeMag > 0) {
    const sx = Math.sin(world.time * 74) * world.fx.shakeMag * (world.fx.shakeTime * 5);
    const sy = Math.cos(world.time * 62) * world.fx.shakeMag * (world.fx.shakeTime * 5);
    ctx.translate(clamp(sx, -12, 12), clamp(sy, -12, 12));
  }

  // Layer 0: Static painterly observatory sky & distant arches.
  ctx.drawImage(sprites.backdrop, 0, 0);

  // Layer 1: Slowly rotating brass astrolabe rings behind the glass chamber.
  drawAstrolabe(ctx, world.time, world.overdriveTimer > 0);

  // Layer 2: Glass chamber interior, honeycomb blueprint, ceiling press & catch buckets.
  drawChamberBack(ctx, world);

  // Layer 3: Clipped chamber contents (orbs, preview highlights, aim guide, cannon shot, beams, particles).
  ctx.save();
  roundRectPath(ctx, CHAMBER_X, CHAMBER_Y, CHAMBER_W, CHAMBER_H, 16);
  ctx.clip();

  drawAimAndPreviews(ctx, world);
  drawCanopyOrbs(ctx, world, sprites);
  drawFallingDrops(ctx, world, sprites);
  drawActiveShot(ctx, world, sprites);
  drawLaserBeams(ctx, world.fx);
  drawParticles(ctx, world.fx);
  drawCeilingPress(ctx, world);
  drawDangerLine(ctx, world);
  drawBuckets(ctx, world);
  drawStageBanner(ctx, world);
  ctx.restore();

  // Layer 4: Ornate brass chamber frame, bounce reflector LEDs & cannon turret.
  drawChamberFrame(ctx, world);
  drawCannonTurret(ctx, world, sprites, hitboxes);
  drawPopups(ctx, world.fx);

  // Layer 5: Diegetic Left & Right instrument wings (hidden behind full title card for clean framing).
  if (world.screen !== SCREEN_TITLE) {
    drawLeftWing(ctx, world);
    drawRightWing(ctx, world, hitboxes);
  }

  // Brief impact / overdrive screen tint flash.
  if (world.fx.flashAlpha > 0.005) {
    ctx.fillStyle = hexWithAlpha(world.fx.flashColor, world.fx.flashAlpha);
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  ctx.restore();

  // Layer 6: Modal overlays (Title / Pause / Stage Clear / Victory / Game Over).
  if (world.screen !== SCREEN_PLAY) {
    drawScreenOverlay(ctx, world, sprites, hitboxes);
  }

  return hitboxes;
}

function drawAstrolabe(ctx, time, overdrive) {
  ctx.save();
  ctx.translate(VIEW_W * 0.5, VIEW_H * 0.52);

  // Outer brass zodiac ring.
  ctx.save();
  ctx.rotate(time * 0.045);
  ctx.strokeStyle = overdrive ? 'rgba(255, 224, 118, 0.42)' : 'rgba(226, 180, 96, 0.22)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 392, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    const len = i % 3 === 0 ? 18 : 9;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 392, Math.sin(a) * 392);
    ctx.lineTo(Math.cos(a) * (392 - len), Math.sin(a) * (392 - len));
    ctx.stroke();
  }
  ctx.restore();

  // Inner counter-rotating meridian arc.
  ctx.save();
  ctx.rotate(-time * 0.075);
  ctx.strokeStyle = overdrive ? 'rgba(255, 238, 168, 0.36)' : 'rgba(128, 210, 235, 0.16)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 16]);
  ctx.beginPath();
  ctx.arc(0, 0, 336, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Floating subtle observatory dust orbs.
  for (let i = 0; i < 14; i++) {
    const a = time * 0.12 + i * 0.9;
    const r = 340 + Math.sin(time * 0.4 + i) * 70;
    const px = Math.cos(a) * r;
    const py = Math.sin(a * 0.85 + i) * 280;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 224, 146, 0.32)' : 'rgba(130, 222, 255, 0.25)';
    ctx.beginPath();
    ctx.arc(px, py, 2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawChamberBack(ctx, world) {
  ctx.save();
  roundRectPath(ctx, CHAMBER_X - 8, CHAMBER_Y - 8, CHAMBER_W + 16, CHAMBER_H + 16, 22);
  ctx.fillStyle = 'rgba(5, 11, 20, 0.62)';
  ctx.fill();

  roundRectPath(ctx, CHAMBER_X, CHAMBER_Y, CHAMBER_W, CHAMBER_H, 16);
  const bg = ctx.createLinearGradient(CHAMBER_X, CHAMBER_Y, CHAMBER_X, CHAMBER_BOTTOM);
  if (world.overdriveTimer > 0) {
    bg.addColorStop(0, 'rgba(34, 28, 16, 0.92)');
    bg.addColorStop(0.55, 'rgba(20, 32, 44, 0.92)');
    bg.addColorStop(1, 'rgba(38, 28, 14, 0.96)');
  } else if (world.cryoShotsLeft > 0) {
    bg.addColorStop(0, 'rgba(12, 34, 52, 0.94)');
    bg.addColorStop(1, 'rgba(8, 22, 36, 0.95)');
  } else {
    bg.addColorStop(0, 'rgba(10, 23, 38, 0.90)');
    bg.addColorStop(0.6, 'rgba(13, 28, 44, 0.88)');
    bg.addColorStop(1, 'rgba(18, 24, 34, 0.94)');
  }
  ctx.fillStyle = bg;
  ctx.fill();

  // Subtle honeycomb hex slot blueprint behind active grid.
  ctx.strokeStyle = world.cryoShotsLeft > 0
    ? 'rgba(140, 232, 255, 0.11)'
    : 'rgba(220, 190, 130, 0.055)';
  ctx.lineWidth = 1;
  for (let r = 0; r < MAX_ROWS - 3; r++) {
    const posY = world.ceilingY + CELL_R + r * CELL_DY;
    if (posY > DANGER_Y + 8) break;
    const cols = rowCols(r);
    for (let c = 0; c < cols; c++) {
      const p = cellToWorld(r, c, world.ceilingY);
      ctx.beginPath();
      ctx.arc(p.x, p.y, CELL_R - 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawAimAndPreviews(ctx, world) {
  if (world.screen !== SCREEN_PLAY || world.shot || !world.aimCache) return;
  if (world.fx.beams.some((b) => b.life > 0.16)) return;

  if (world.aimCache.mode === 'laser') {
    const laser = world.aimCache.laser;
    ctx.save();
    ctx.strokeStyle = 'rgba(94, 244, 255, 0.72)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = -world.time * 90;
    ctx.beginPath();
    laser.points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.setLineDash([]);
    for (const h of laser.hitCells) {
      ctx.strokeStyle = '#d4fdff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(h.x, h.y, CELL_R + 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  const path = world.aimCache.path;
  const activeColor = world.equippedSpecial
    ? SPECIALS[world.equippedSpecial].glow
    : ORB_COLORS[world.currentColor].light;

  ctx.save();
  // Soft glow line beneath dashed chevrons.
  ctx.strokeStyle = hexWithAlpha(
    world.equippedSpecial ? SPECIALS[world.equippedSpecial].color : ORB_COLORS[world.currentColor].main,
    0.26
  );
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  path.segments.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();

  // Animated bright dotted aim sight showing wall rebound trajectory.
  ctx.strokeStyle = activeColor;
  ctx.lineWidth = 3;
  ctx.setLineDash([5, 11]);
  ctx.lineDashOffset = -world.time * 68;
  ctx.beginPath();
  path.segments.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.setLineDash([]);

  // Wall bounce pivot rings.
  for (const bp of path.bouncePoints) {
    const r = 10 + Math.sin(world.time * 10 + bp.index) * 2;
    ctx.strokeStyle = '#ffe28e';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff5cf';
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ghost snap preview orb at exact target hex slot.
  if (path.snap) {
    const pulse = 0.55 + 0.25 * Math.sin(world.time * 9);
    ctx.strokeStyle = activeColor;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(path.snap.x, path.snap.y, CELL_R - 2, 0, Math.PI * 2);
    ctx.stroke();

    if (world.equippedSpecial === 'bomb') {
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = '#ff9d4a';
      ctx.beginPath();
      ctx.arc(path.snap.x, path.snap.y, SPECIALS.bomb.blastRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;
  }

  // Highlight orbs that will pop on this shot!
  if (path.previewKeys.length > 0) {
    ctx.strokeStyle = '#fff5b8';
    ctx.lineWidth = 3.5;
    for (const k of path.previewKeys) {
      const cell = world.grid.get(k);
      if (!cell) continue;
      const p = cellToWorld(cell.row, cell.col, world.ceilingY);
      ctx.beginPath();
      ctx.arc(p.x, p.y, CELL_R + 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (path.previewDropKeys.length > 0) {
    let sumX = 0;
    let sumY = 0;
    let maxY = 0;
    let cnt = 0;
    ctx.strokeStyle = 'rgba(118, 232, 255, 0.92)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([5, 4]);
    for (const k of path.previewDropKeys) {
      const cell = world.grid.get(k);
      if (!cell) continue;
      const p = cellToWorld(cell.row, cell.col, world.ceilingY);
      sumX += p.x;
      sumY += p.y;
      if (p.y > maxY) maxY = p.y;
      cnt++;
      ctx.beginPath();
      ctx.arc(p.x, p.y, CELL_R + 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    if (cnt > 0) {
      const bx = sumX / cnt;
      const by = maxY + CELL_R + 18;
      roundRectPath(ctx, bx - 44, by - 11, 88, 22, 11);
      ctx.fillStyle = 'rgba(8, 28, 46, 0.88)';
      ctx.fill();
      ctx.strokeStyle = '#7beeff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#bff6ff';
      ctx.font = '800 11px "Bahnschrift", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`DROP ×${cnt}`, bx, by + 1);
      ctx.textBaseline = 'alphabetic';
    }
  }
  ctx.restore();
}

function drawCanopyOrbs(ctx, world, sprites) {
  const half = sprites.half;
  const size = sprites.size;

  // Draw delicate link threads connecting nearby matching preview cluster.
  for (const cell of world.grid.values()) {
    const pos = cellToWorld(cell.row, cell.col, world.ceilingY);
    const x = pos.x + cell.rippleX;
    const y = pos.y + cell.rippleY;
    const scale = cell.spawnScale;

    ctx.save();
    ctx.translate(x, y);
    if (scale !== 1) ctx.scale(scale, scale);

    if (cell.type === CELL_STONE) {
      ctx.drawImage(sprites.specials.stone, -half, -half, size, size);
    } else if (cell.type === CELL_CROWN) {
      const glow = 1 + Math.sin(world.time * 5 + cell.col) * 0.045;
      ctx.scale(glow, glow);
      ctx.drawImage(sprites.specials.crown, -half, -half, size, size);
    } else {
      const sprite = sprites.colorOrbs[Math.max(0, cell.color % sprites.colorOrbs.length)];
      ctx.drawImage(sprite, -half, -half, size, size);
      if (cell.type === CELL_FROST) {
        const ov = cell.hp >= 2 ? sprites.specials.frostFull : sprites.specials.frostCracked;
        ctx.drawImage(ov, -half, -half, size, size);
      } else if (cell.type === CELL_VOLATILE) {
        ctx.drawImage(sprites.specials.volatile, -half, -half, size, size);
        if (cell.heat >= 1) {
          ctx.fillStyle = `rgba(255, 84, 32, ${0.3 + 0.25 * Math.sin(world.time * 18)})`;
          ctx.beginPath();
          ctx.arc(0, 0, CELL_R, 0, Math.PI * 2);
          ctx.fill();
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
  const half = sprites.half;
  const size = sprites.size;
  for (const d of world.drops) {
    // Subtle luminous falling streak.
    ctx.strokeStyle = hexWithAlpha(d.tint, 0.35);
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - d.vx * 0.035, d.y - d.vy * 0.035);
    ctx.stroke();

    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    const img = d.type === CELL_STONE
      ? sprites.specials.stone
      : d.type === CELL_CROWN
        ? sprites.specials.crown
        : sprites.colorOrbs[Math.max(0, d.color % sprites.colorOrbs.length)];
    ctx.drawImage(img, -half, -half, size, size);
    ctx.restore();
  }
}

function drawActiveShot(ctx, world, sprites) {
  const shot = world.shot;
  if (!shot) return;
  const tint = shot.special ? SPECIALS[shot.special].color : ORB_COLORS[shot.color].rim;

  // Ribbon light trail.
  if (shot.trail.length >= 2) {
    for (let i = 1; i < shot.trail.length; i++) {
      const t = i / shot.trail.length;
      ctx.strokeStyle = hexWithAlpha(tint, t * 0.58);
      ctx.lineWidth = 4 + t * 24;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(shot.trail[i - 1].x, shot.trail[i - 1].y);
      ctx.lineTo(shot.trail[i].x, shot.trail[i].y);
      ctx.stroke();
    }
  }

  ctx.save();
  ctx.translate(shot.x, shot.y);
  const sq = shot.squash || 0;
  ctx.scale(1 - sq * 0.4, 1 + sq * 0.35);
  const img = shot.special === 'bomb'
    ? sprites.specials.bomb
    : shot.special === 'prism'
      ? sprites.specials.prism
      : sprites.colorOrbs[shot.color];
  ctx.drawImage(img, -sprites.half, -sprites.half, sprites.size, sprites.size);
  ctx.restore();
}

function drawLaserBeams(ctx, fx) {
  for (const b of fx.beams) {
    const a = b.life / b.maxLife;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = hexWithAlpha(b.color, a * 0.45);
    ctx.lineWidth = 24 * a + 4;
    ctx.beginPath();
    b.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 255, 255, ${a})`;
    ctx.lineWidth = 7 * a + 2;
    ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(ctx, fx) {
  for (const r of fx.rings) {
    const t = r.life / r.maxLife;
    ctx.save();
    ctx.strokeStyle = hexWithAlpha(r.color, t * 0.9);
    ctx.lineWidth = r.lineWidth * t + 1;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const p of fx.shards) {
    const t = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 1.4);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    if (p.shape === 'shard') {
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.lineTo(p.size * 0.75, p.size * 0.65);
      ctx.lineTo(-p.size * 0.6, p.size * 0.45);
      ctx.closePath();
      ctx.fill();
    } else if (p.shape === 'spark') {
      ctx.fillRect(-p.size, -p.size * 0.35, p.size * 2, p.size * 0.7);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawCeilingPress(ctx, world) {
  const barY = world.ceilingY;
  // Brass hydraulic piston shafts.
  const pistons = [CHAMBER_X + 68, CHAMBER_X + CHAMBER_W * 0.5, CHAMBER_X + CHAMBER_W - 68];
  for (const px of pistons) {
    const g = ctx.createLinearGradient(px - 10, 0, px + 10, 0);
    g.addColorStop(0, '#5c411f');
    g.addColorStop(0.45, '#f0cc7e');
    g.addColorStop(1, '#4c3416');
    ctx.fillStyle = g;
    ctx.fillRect(px - 9, CHAMBER_Y, 18, Math.max(0, barY - CHAMBER_Y));
  }

  // Main ceiling press beam.
  const beam = ctx.createLinearGradient(0, barY - 22, 0, barY + 2);
  beam.addColorStop(0, world.cryoShotsLeft > 0 ? '#7adcf7' : '#e7be70');
  beam.addColorStop(0.5, world.cryoShotsLeft > 0 ? '#277fa8' : '#9c6e2f');
  beam.addColorStop(1, world.cryoShotsLeft > 0 ? '#113f5c' : '#4a3113');
  ctx.fillStyle = beam;
  ctx.fillRect(CHAMBER_X, barY - 18, CHAMBER_W, 18);

  // Subtle rivet studs across press beam.
  ctx.fillStyle = world.cryoShotsLeft > 0 ? '#dff8ff' : '#fff0be';
  for (let x = CHAMBER_X + 24; x < CHAMBER_X + CHAMBER_W - 12; x += 44) {
    ctx.beginPath();
    ctx.arc(x, barY - 9, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDangerLine(ctx, world) {
  const d = world.dangerLevel;
  const pulse = 0.45 + 0.55 * Math.sin(world.time * (4 + d * 8));
  const alpha = 0.24 + d * 0.58 * pulse;

  ctx.save();
  if (d > 0.35) {
    const grad = ctx.createLinearGradient(0, DANGER_Y - 34, 0, DANGER_Y + 4);
    grad.addColorStop(0, 'rgba(255, 68, 86, 0)');
    grad.addColorStop(1, `rgba(255, 68, 86, ${d * 0.25 * pulse})`);
    ctx.fillStyle = grad;
    ctx.fillRect(CHAMBER_X, DANGER_Y - 34, CHAMBER_W, 38);
  }

  ctx.strokeStyle = `rgba(255, 88, 102, ${alpha})`;
  ctx.lineWidth = d > 0.5 ? 2.8 : 1.8;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(CHAMBER_X + 10, DANGER_Y);
  ctx.lineTo(CHAMBER_X + CHAMBER_W - 10, DANGER_Y);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = `rgba(255, 160, 168, ${0.42 + d * 0.5})`;
  ctx.font = '700 10px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('DANGER HORIZON', CHAMBER_X + CHAMBER_W - 14, DANGER_Y - 6);
  ctx.restore();
}

function drawBuckets(ctx, world) {
  const n = BUCKET_MULTIPLIERS.length;
  const bw = CHAMBER_W / n;
  for (let i = 0; i < n; i++) {
    const mult = BUCKET_MULTIPLIERS[i];
    const x = CHAMBER_X + i * bw;
    const flash = world.bucketFlash[i];
    const bg = ctx.createLinearGradient(x, BUCKET_Y, x, CHAMBER_BOTTOM);
    const isJackpot = mult === 5;
    bg.addColorStop(0, flash > 0 ? 'rgba(255, 224, 128, 0.55)' : isJackpot ? 'rgba(255, 194, 62, 0.28)' : 'rgba(24, 48, 70, 0.65)');
    bg.addColorStop(1, isJackpot ? 'rgba(130, 80, 12, 0.85)' : 'rgba(12, 22, 34, 0.92)');
    ctx.fillStyle = bg;
    ctx.fillRect(x, BUCKET_Y, bw, BUCKET_H);

    // Divider post.
    ctx.fillStyle = isJackpot ? '#ffd976' : '#c69a50';
    ctx.fillRect(x, BUCKET_Y - 2, 3, BUCKET_H + 2);

    ctx.fillStyle = isJackpot ? '#fff2b8' : mult >= 3 ? '#ffd878' : '#b8d7e8';
    ctx.font = `${isJackpot ? 800 : 700} ${isJackpot ? 18 : 15}px "Bahnschrift", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`×${mult}`, x + bw * 0.5, BUCKET_Y + BUCKET_H * 0.54);
  }
}

function drawStageBanner(ctx, world) {
  if (world.lastBannerTimer <= 0 || !world.lastBanner || world.screen !== SCREEN_PLAY) return;
  const alpha = Math.min(1, world.lastBannerTimer * 1.4);
  ctx.save();
  ctx.globalAlpha = alpha;
  roundRectPath(ctx, CANNON_X - 180, CHAMBER_Y + 58, 360, 42, 21);
  ctx.fillStyle = 'rgba(10, 22, 36, 0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 200, 114, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#ffebb0';
  ctx.font = '700 15px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.lastBanner, CANNON_X, CHAMBER_Y + 79);
  ctx.restore();
}

function drawChamberFrame(ctx, world) {
  // Glowing bounce-wall flash waves when an orb rebounds.
  for (const wf of world.fx.wallFlashes) {
    const a = wf.life / wf.maxLife;
    const x = wf.wall === 'left' ? CHAMBER_X : CHAMBER_X + CHAMBER_W;
    const grad = ctx.createRadialGradient(x, wf.y, 4, x, wf.y, 92);
    grad.addColorStop(0, hexWithAlpha(wf.color, a * 0.92));
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, wf.y, 92, 0, Math.PI * 2);
    ctx.fill();
  }

  // Outer brass bezel.
  const brass = ctx.createLinearGradient(CHAMBER_X, CHAMBER_Y, CHAMBER_X + CHAMBER_W, CHAMBER_BOTTOM);
  brass.addColorStop(0, world.overdriveTimer > 0 ? '#fff0a8' : '#f2cb79');
  brass.addColorStop(0.35, world.cryoShotsLeft > 0 ? '#7adcf7' : '#a87834');
  brass.addColorStop(0.7, world.overdriveTimer > 0 ? '#ffd04d' : '#e6be6c');
  brass.addColorStop(1, '#6f4b1d');
  ctx.strokeStyle = brass;
  ctx.lineWidth = 6;
  roundRectPath(ctx, CHAMBER_X, CHAMBER_Y, CHAMBER_W, CHAMBER_H, 16);
  ctx.stroke();

  // Inner specular hairline.
  ctx.strokeStyle = 'rgba(255, 248, 224, 0.35)';
  ctx.lineWidth = 1.4;
  roundRectPath(ctx, CHAMBER_X + 3, CHAMBER_Y + 3, CHAMBER_W - 6, CHAMBER_H - 6, 13);
  ctx.stroke();

  // Illuminated aim wall-hit reflector dots.
  if (world.screen === SCREEN_PLAY && world.aimCache?.mode === 'ball') {
    for (const bp of world.aimCache.path.bouncePoints) {
      const x = bp.wall === 'left' ? CHAMBER_X : CHAMBER_X + CHAMBER_W;
      ctx.fillStyle = '#ffe590';
      ctx.fillRect(x - 3, bp.y - 16, 6, 32);
    }
  }
}

function drawCannonTurret(ctx, world, sprites, hitboxes) {
  ctx.save();
  // Charge ring arc around base.
  const baseR = 52;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(CANNON_X, CANNON_Y, baseR, Math.PI, Math.PI * 2);
  ctx.stroke();

  const chFrac = world.specialCharge / SPECIAL_MAX;
  ctx.strokeStyle = world.overdriveTimer > 0 ? '#ffe578' : '#4ee8ff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(CANNON_X, CANNON_Y, baseR, Math.PI, Math.PI + Math.PI * chFrac);
  ctx.stroke();

  // Press countdown pips in a clean dark brass capsule beneath cannon arc.
  const pipCount = world.pressMax;
  const capW = pipCount * 14 + 14;
  roundRectPath(ctx, CANNON_X - capW * 0.5, CANNON_Y + 34, capW, 16, 8);
  ctx.fillStyle = 'rgba(8, 18, 30, 0.88)';
  ctx.fill();
  ctx.strokeStyle = world.cryoShotsLeft > 0 ? 'rgba(115, 226, 255, 0.7)' : 'rgba(231, 190, 112, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  const startX = CANNON_X - ((pipCount - 1) * 14) * 0.5;
  for (let i = 0; i < pipCount; i++) {
    const filled = i < world.pressCountdown;
    ctx.fillStyle = world.cryoShotsLeft > 0
      ? '#73e2ff'
      : filled
        ? (world.pressCountdown <= 2 ? '#ff6270' : '#f4cf7c')
        : 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.arc(startX + i * 14, CANNON_Y + 42, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rotating aiming barrel with recoil spring.
  ctx.save();
  ctx.translate(CANNON_X, CANNON_Y);
  ctx.rotate(world.aimAngle + Math.PI * 0.5);
  const rec = world.recoil * 9;
  const barrel = ctx.createLinearGradient(-16, 0, 16, 0);
  barrel.addColorStop(0, '#5e421c');
  barrel.addColorStop(0.5, '#f4d386');
  barrel.addColorStop(1, '#5e421c');
  ctx.fillStyle = barrel;
  roundRectPath(ctx, -14, -58 + rec, 28, 48, 8);
  ctx.fill();
  ctx.strokeStyle = '#fff0c2';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Glowing muzzle ring matching loaded orb.
  const mzColor = world.equippedSpecial ? SPECIALS[world.equippedSpecial].color : ORB_COLORS[world.currentColor].main;
  ctx.fillStyle = mzColor;
  ctx.fillRect(-10, -56 + rec, 20, 6);
  ctx.restore();

  // Brass cradle ring.
  ctx.fillStyle = '#241b12';
  ctx.strokeStyle = '#e7be70';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(CANNON_X, CANNON_Y, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Loaded orb inside cannon cradle.
  if (!world.shot) {
    const img = world.equippedSpecial === 'bomb'
      ? sprites.specials.bomb
      : world.equippedSpecial === 'prism'
        ? sprites.specials.prism
        : world.equippedSpecial === 'laser'
          ? sprites.specials.laser
          : sprites.colorOrbs[world.currentColor];
    ctx.drawImage(img, CANNON_X - sprites.half, CANNON_Y - sprites.half, sprites.size, sprites.size);
  }

  // Reserve Next / Swap satellite ring (clickable!).
  ctx.fillStyle = 'rgba(12, 24, 38, 0.88)';
  ctx.strokeStyle = '#c89b50';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(CANNON_SWAP_X, CANNON_SWAP_Y, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const nextImg = sprites.colorOrbs[world.nextColor];
  ctx.drawImage(nextImg, CANNON_SWAP_X - 23, CANNON_SWAP_Y - 23, 46, 46);
  ctx.fillStyle = '#ffe9ad';
  ctx.font = '700 9px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NEXT [Q]', CANNON_SWAP_X, CANNON_SWAP_Y + 36);

  if (world.screen === SCREEN_PLAY) {
    hitboxes.push({
      id: 'swap',
      x: CANNON_SWAP_X - 30,
      y: CANNON_SWAP_Y - 30,
      w: 60,
      h: 68,
    });
  }

  ctx.restore();
}

function drawLeftWing(ctx, world) {
  const x = 32;
  const w = 300;
  ctx.save();

  // Brand emblem plaque with big iconic number 9000.
  drawPanel(ctx, x, 30, w, 122);
  ctx.fillStyle = '#ffe399';
  ctx.font = '800 30px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HELIOS', x + w * 0.5, 72);
  const numGrad = ctx.createLinearGradient(0, 76, 0, 124);
  numGrad.addColorStop(0, '#fff7d4');
  numGrad.addColorStop(0.55, '#ffbe3d');
  numGrad.addColorStop(1, '#d9711e');
  ctx.fillStyle = numGrad;
  ctx.font = '900 48px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('9000', x + w * 0.5, 118);
  ctx.fillStyle = 'rgba(182, 224, 245, 0.78)';
  ctx.font = '600 11px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(world.mode === 'endless' ? 'ENDLESS OBSERVATORY' : 'CAMPAIGN · 5 CHAMBERS', x + w * 0.5, 138);

  // Score & Best telemetry panel.
  drawPanel(ctx, x, 168, w, 152);
  drawLabelValue(ctx, x + 22, 198, 'SCORE', world.score.toLocaleString('en-US'), '#fff3c9', 36);
  drawLabelValue(ctx, x + 22, 266, 'BEST', world.bestScore.toLocaleString('en-US'), '#a8dff7', 22);
  drawLabelValue(
    ctx,
    x + w - 22,
    266,
    'COMBO',
    world.combo > 1 ? `×${world.combo}` : '×1',
    world.combo >= 3 ? '#ffcf5c' : '#d2e2ed',
    22,
    'right'
  );

  // Stage & objective panel.
  const remain = countRemovableOrbs(world.grid);
  drawPanel(ctx, x, 336, w, 132);
  const stLabel = world.mode === 'campaign'
    ? `STAGE ${world.stageIndex} / ${TOTAL_CAMPAIGN_STAGES}`
    : `WAVE ${world.stageIndex}`;
  ctx.fillStyle = '#ffdf92';
  ctx.font = '700 13px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(stLabel, x + 22, 366);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '700 20px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(world.stageInfo?.name ?? '', x + 22, 392);

  // Remaining orbs bar.
  ctx.fillStyle = 'rgba(182, 224, 245, 0.8)';
  ctx.font = '600 12px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(`ORBS LEFT: ${remain}`, x + 22, 422);
  ctx.textAlign = 'right';
  ctx.fillText(world.cryoShotsLeft > 0 ? `FROZEN ${world.cryoShotsLeft}` : `PRESS IN ${world.pressCountdown}`, x + w - 22, 422);

  const barRatio = clamp(1 - remain / Math.max(1, world.stageInitialOrbs), 0.05, 1);
  drawBar(ctx, x + 22, 434, w - 44, 12, barRatio, '#24df90', '#b8ffde');

  // Overdrive 9000 solar meter.
  drawPanel(ctx, x, 484, w, 98);
  ctx.textAlign = 'left';
  ctx.fillStyle = world.overdriveTimer > 0 ? '#fff0a3' : '#ffd884';
  ctx.font = '700 13px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(
    world.overdriveTimer > 0 ? `OVERDRIVE ×2 · ${world.overdriveTimer.toFixed(1)}s` : 'OVERDRIVE 9000 CORE',
    x + 22,
    514
  );
  drawBar(
    ctx,
    x + 22,
    528,
    w - 44,
    18,
    world.overdrive / OVERDRIVE_MAX,
    world.overdriveTimer > 0 ? '#fff0a3' : '#ff9836',
    '#ffdf78'
  );
  ctx.fillStyle = 'rgba(205, 228, 245, 0.72)';
  ctx.font = '500 11px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('Bank shots & combos fill core → ×2 score', x + 22, 566);

  // Compact stats badge strip.
  drawPanel(ctx, x, 598, w, 92);
  drawMiniStat(ctx, x + 58, 646, 'BANKS', String(world.bankShots), '#ffcf70');
  drawMiniStat(ctx, x + 150, 646, 'DROPS', String(world.orbsDropped), '#70e2ff');
  drawMiniStat(ctx, x + 242, 646, 'CROWNS', String(world.crownsClaimed), '#ffe88a');
  ctx.restore();
}

function drawRightWing(ctx, world, hitboxes) {
  const x = VIEW_W - 332;
  const w = 300;
  ctx.save();

  // Special Arsenal panel with explicit risk-reward trade-off copy!
  drawPanel(ctx, x, 30, w, 464);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffdf92';
  ctx.font = '700 14px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('TACTICAL ARSENAL', x + 20, 58);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#7beeff';
  ctx.font = '700 14px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(`${Math.floor(world.specialCharge)}%`, x + w - 20, 58);

  drawBar(ctx, x + 20, 70, w - 40, 12, world.specialCharge / SPECIAL_MAX, '#33d8ff', '#ccf9ff');

  let cy = 96;
  for (const id of SPECIAL_ORDER) {
    const sp = SPECIALS[id];
    const ready = world.specialCharge >= sp.cost;
    const active = world.equippedSpecial === id;
    const h = 86;

    roundRectPath(ctx, x + 16, cy, w - 32, h, 12);
    ctx.fillStyle = active
      ? 'rgba(255, 224, 128, 0.24)'
      : ready
        ? 'rgba(22, 46, 68, 0.85)'
        : 'rgba(10, 20, 32, 0.62)';
    ctx.fill();
    ctx.strokeStyle = active ? '#ffe894' : ready ? hexWithAlpha(sp.color, 0.8) : 'rgba(255,255,255,0.12)';
    ctx.lineWidth = active ? 2.4 : 1.4;
    ctx.stroke();

    // Key badge.
    roundRectPath(ctx, x + 28, cy + 12, 26, 26, 6);
    ctx.fillStyle = ready ? sp.color : 'rgba(120, 136, 154, 0.32)';
    ctx.fill();
    ctx.fillStyle = '#091520';
    ctx.font = '800 14px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sp.key, x + 41, cy + 25);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = ready ? '#f6fbff' : 'rgba(190, 205, 220, 0.5)';
    ctx.font = '700 15px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(sp.name, x + 64, cy + 28);

    ctx.textAlign = 'right';
    ctx.fillStyle = ready ? '#ffe394' : 'rgba(180, 195, 210, 0.45)';
    ctx.font = '700 12px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(active ? 'ARMED' : `${sp.cost}%`, x + w - 28, cy + 27);

    ctx.textAlign = 'left';
    ctx.fillStyle = ready ? '#9df5c8' : 'rgba(150, 200, 180, 0.42)';
    ctx.font = '600 11px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(`+ ${sp.reward}`, x + 28, cy + 53);

    ctx.fillStyle = ready ? '#ffaa9b' : 'rgba(200, 150, 150, 0.38)';
    ctx.fillText(`− ${sp.risk}`, x + 28, cy + 71);

    if (world.screen === SCREEN_PLAY) {
      hitboxes.push({ id: `special:${id}`, x: x + 16, y: cy, w: w - 32, h });
    }
    cy += h + 10;
  }

  // Controls strip + quick action buttons.
  drawPanel(ctx, x, 510, w, 180);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffdf92';
  ctx.font = '700 12px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('CONTROLS', x + 20, 536);

  const lines = [
    ['MOUSE / ← →', 'Aim (+ Shift micro)'],
    ['CLICK / SPACE', 'Fire orb'],
    ['Q / E / RMB', 'Swap next orb'],
    ['1 – 4', 'Trigger special orb'],
  ];
  let ly = 560;
  for (const [k, v] of lines) {
    ctx.fillStyle = '#ffeab0';
    ctx.font = '700 11px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(k, x + 20, ly);
    ctx.fillStyle = '#b9d6e8';
    ctx.font = '500 11px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(v, x + w - 20, ly);
    ly += 20;
  }

  // Audio, Pause, Restart pill buttons.
  const btnY = 640;
  const btnW = 82;
  drawMiniBtn(ctx, x + 20, btnY, btnW, 34, isMuted() ? 'MUTED' : 'SFX ON', isMuted() ? '#7d8a96' : '#35d698');
  drawMiniBtn(ctx, x + 109, btnY, btnW, 34, 'PAUSE', '#e7be70');
  drawMiniBtn(ctx, x + 198, btnY, btnW, 34, 'RETRY', '#ff8b78');

  hitboxes.push({ id: 'mute', x: x + 20, y: btnY, w: btnW, h: 34 });
  hitboxes.push({ id: 'pause', x: x + 109, y: btnY, w: btnW, h: 34 });
  hitboxes.push({ id: 'restart', x: x + 198, y: btnY, w: btnW, h: 34 });

  ctx.restore();
}

function drawPopups(ctx, fx) {
  for (const pop of fx.popups) {
    const t = Math.max(0, pop.life / pop.maxLife);
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 2.2);
    ctx.font = `800 ${pop.size}px "Bahnschrift", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (pop.banner) {
      const tw = ctx.measureText(pop.text).width;
      roundRectPath(ctx, pop.x - tw * 0.5 - 16, pop.y - 16, tw + 32, 32, 16);
      ctx.fillStyle = 'rgba(8, 18, 30, 0.86)';
      ctx.fill();
      ctx.strokeStyle = pop.color;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else {
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = 'rgba(6, 12, 22, 0.92)';
      ctx.strokeText(pop.text, pop.x, pop.y);
    }
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y + 1);
    ctx.restore();
  }
}

export function drawPanel(ctx, x, y, w, h) {
  roundRectPath(ctx, x, y, w, h, 16);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, 'rgba(13, 29, 46, 0.86)');
  g.addColorStop(1, 'rgba(8, 18, 30, 0.92)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 189, 108, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function drawLabelValue(ctx, x, y, label, val, color, size, align = 'left') {
  ctx.textAlign = align;
  ctx.fillStyle = 'rgba(182, 224, 245, 0.78)';
  ctx.font = '700 12px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = color;
  ctx.font = `800 ${size}px "Bahnschrift", "Segoe UI", sans-serif`;
  ctx.fillText(val, x, y + size - 1);
}

function drawMiniStat(ctx, cx, cy, label, value, color) {
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.font = '800 24px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(value, cx, cy);
  ctx.fillStyle = 'rgba(182, 224, 245, 0.72)';
  ctx.font = '700 10px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(label, cx, cy + 18);
}

function drawBar(ctx, x, y, w, h, ratio, colorA, colorB) {
  roundRectPath(ctx, x, y, w, h, h * 0.5);
  ctx.fillStyle = 'rgba(4, 10, 18, 0.72)';
  ctx.fill();
  const fw = Math.max(0, Math.min(1, ratio)) * w;
  if (fw > 2) {
    roundRectPath(ctx, x, y, fw, h, h * 0.5);
    const g = ctx.createLinearGradient(x, y, x + fw, y);
    g.addColorStop(0, colorA);
    g.addColorStop(1, colorB);
    ctx.fillStyle = g;
    ctx.fill();
  }
}

function drawMiniBtn(ctx, x, y, w, h, label, strokeColor) {
  roundRectPath(ctx, x, y, w, h, 8);
  ctx.fillStyle = 'rgba(18, 38, 56, 0.9)';
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#eef8ff';
  ctx.font = '700 11px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w * 0.5, y + h * 0.54);
  ctx.textBaseline = 'alphabetic';
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function hexWithAlpha(hex, alpha) {
  if (!hex || hex[0] !== '#') return `rgba(255,255,255,${alpha})`;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export { GAME_TITLE };
