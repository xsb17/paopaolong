// Modal UI overlays for HELIOS 9000: Title / Mode Select, Pause, Stage Clear, Victory, and Game Over.
// All screens are rendered cleanly on canvas with exact clickable button hitboxes.

import {
  GAME_SUBTITLE,
  SPECIAL_ORDER,
  SPECIALS,
  VIEW_H,
  VIEW_W,
} from './config.js';
import { TOTAL_CAMPAIGN_STAGES } from './levels.js';
import {
  getGrade,
  SCREEN_OVER,
  SCREEN_PAUSE,
  SCREEN_STAGE_CLEAR,
  SCREEN_TITLE,
  SCREEN_VICTORY,
} from './world.js';

export function drawScreenOverlay(ctx, world, sprites, hitboxes) {
  if (world.screen === SCREEN_TITLE) {
    drawTitleScreen(ctx, world, sprites, hitboxes);
  } else if (world.screen === SCREEN_PAUSE) {
    drawPauseOverlay(ctx, hitboxes);
  } else if (world.screen === SCREEN_STAGE_CLEAR) {
    drawStageClearOverlay(ctx, world, hitboxes);
  } else if (world.screen === SCREEN_VICTORY) {
    drawResultsOverlay(ctx, world, hitboxes, true);
  } else if (world.screen === SCREEN_OVER) {
    drawResultsOverlay(ctx, world, hitboxes, false);
  }
}

function drawTitleScreen(ctx, world, sprites, hitboxes) {
  ctx.save();
  // Soft radial veil letting the glowing live bubble chamber shine right behind the title.
  const veil = ctx.createRadialGradient(VIEW_W * 0.5, VIEW_H * 0.5, 160, VIEW_W * 0.5, VIEW_H * 0.5, 760);
  veil.addColorStop(0, 'rgba(6, 15, 26, 0.42)');
  veil.addColorStop(1, 'rgba(4, 10, 20, 0.80)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Floating decorative jewel orbs flanking the hero emblem.
  const orbPositions = [
    { x: 185, y: 205, s: sprites.colorOrbs[0], p: 0 },
    { x: 120, y: 390, s: sprites.specials.crown, p: 1.4 },
    { x: 242, y: 525, s: sprites.colorOrbs[3], p: 2.3 },
    { x: 1095, y: 205, s: sprites.colorOrbs[2], p: 0.7 },
    { x: 1160, y: 390, s: sprites.specials.prism, p: 1.9 },
    { x: 1038, y: 525, s: sprites.colorOrbs[4], p: 3.1 },
  ];
  for (const o of orbPositions) {
    const oy = o.y + Math.sin(world.time * 1.8 + o.p) * 10;
    ctx.drawImage(o.s, o.x - 42, oy - 42, 84, 84);
  }

  // Hero glass card.
  const cw = 700;
  const ch = 516;
  const cx = (VIEW_W - cw) * 0.5;
  const cy = (VIEW_H - ch) * 0.5;
  drawCard(ctx, cx, cy, cw, ch, '#f2ca77');

  // Subtle sunburst emblem behind title.
  ctx.save();
  ctx.translate(VIEW_W * 0.5, cy + 108);
  ctx.strokeStyle = 'rgba(255, 218, 128, 0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#a8e2ff';
  ctx.font = '700 13px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(GAME_SUBTITLE, VIEW_W * 0.5, cy + 52);

  // Centered title wordmark with massive bold 9000.
  ctx.font = '900 58px "Bahnschrift", "Segoe UI", sans-serif';
  const wWord = ctx.measureText('HELIOS').width;
  ctx.font = '900 74px "Bahnschrift", "Segoe UI", sans-serif';
  const wNum = ctx.measureText('9000').width;
  const gapTitle = 22;
  const totalTitle = wWord + gapTitle + wNum;
  const startTX = VIEW_W * 0.5 - totalTitle * 0.5;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff5d6';
  ctx.font = '900 58px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('HELIOS', startTX, cy + 122);

  const numGrad = ctx.createLinearGradient(0, cy + 66, 0, cy + 132);
  numGrad.addColorStop(0, '#fffce0');
  numGrad.addColorStop(0.5, '#ffbe33');
  numGrad.addColorStop(1, '#e66e1a');
  ctx.fillStyle = numGrad;
  ctx.font = '900 74px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('9000', startTX + wWord + gapTitle, cy + 128);
  ctx.textAlign = 'center';

  ctx.fillStyle = '#cce3f2';
  ctx.font = '600 15px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('Bank glass orbs off brass walls · Shatter hazard reefs · Master risk-reward specials', VIEW_W * 0.5, cy + 168);

  // Mode buttons (Campaign / Endless).
  const modeW = 248;
  const modeH = 74;
  const mGap = 24;
  const mx1 = VIEW_W * 0.5 - modeW - mGap * 0.5;
  const mx2 = VIEW_W * 0.5 + mGap * 0.5;
  const my = cy + 196;
  drawModeCard(ctx, mx1, my, modeW, modeH, 'CAMPAIGN', `${TOTAL_CAMPAIGN_STAGES} Handcrafted Chambers`, world.mode === 'campaign');
  drawModeCard(ctx, mx2, my, modeW, modeH, 'ENDLESS', 'Escalating Wave High-Score', world.mode === 'endless');
  hitboxes.push({ id: 'mode:campaign', x: mx1, y: my, w: modeW, h: modeH });
  hitboxes.push({ id: 'mode:endless', x: mx2, y: my, w: modeW, h: modeH });

  // Primary Play button.
  const pw = 290;
  const ph = 58;
  const px = (VIEW_W - pw) * 0.5;
  const py = cy + 296;
  drawPrimaryButton(ctx, px, py, pw, ph, world.mode === 'campaign' ? 'LAUNCH CAMPAIGN' : 'LAUNCH ENDLESS');
  hitboxes.push({ id: 'play', x: px, y: py, w: pw, h: ph });

  // Special orbs risk-reward teaser strip.
  const sxStart = cx + 44;
  const sStep = (cw - 88) / 4;
  SPECIAL_ORDER.forEach((id, idx) => {
    const sp = SPECIALS[id];
    const tx = sxStart + idx * sStep + sStep * 0.5;
    ctx.fillStyle = sp.color;
    ctx.font = '800 12px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(`[${sp.key}] ${sp.short}`, tx, cy + 394);
    ctx.fillStyle = 'rgba(210, 232, 248, 0.78)';
    ctx.font = '500 10px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(sp.reward, tx, cy + 412);
  });

  // Footer controls bar.
  ctx.fillStyle = 'rgba(255, 224, 150, 0.85)';
  ctx.font = '600 12px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('MOUSE / ← → AIM   ·   CLICK / SPACE FIRE   ·   Q / RMB SWAP   ·   1–4 SPECIALS   ·   M MUTE', VIEW_W * 0.5, cy + 452);

  if (world.bestScore > 0) {
    ctx.fillStyle = '#ffe596';
    ctx.font = '700 13px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(`HIGH SCORE  ·  ${world.bestScore.toLocaleString('en-US')}`, VIEW_W * 0.5, cy + 486);
  }
  ctx.restore();
}

function drawPauseOverlay(ctx, hitboxes) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 18, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const cw = 390;
  const ch = 290;
  const cx = (VIEW_W - cw) * 0.5;
  const cy = (VIEW_H - ch) * 0.5;
  drawCard(ctx, cx, cy, cw, ch, '#e7be70');

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff1c4';
  ctx.font = '800 34px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('PAUSED', VIEW_W * 0.5, cy + 64);

  const bw = 240;
  const bx = (VIEW_W - bw) * 0.5;
  drawPrimaryButton(ctx, bx, cy + 102, bw, 48, 'RESUME [P]');
  drawSecondaryButton(ctx, bx, cy + 162, bw, 44, 'RESTART [R]');
  drawSecondaryButton(ctx, bx, cy + 218, bw, 44, 'TITLE MENU');

  hitboxes.push({ id: 'resume', x: bx, y: cy + 102, w: bw, h: 48 });
  hitboxes.push({ id: 'restart', x: bx, y: cy + 162, w: bw, h: 44 });
  hitboxes.push({ id: 'menu', x: bx, y: cy + 218, w: bw, h: 44 });
  ctx.restore();
}

function drawStageClearOverlay(ctx, world, hitboxes) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 16, 26, 0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const cw = 480;
  const ch = 340;
  const cx = (VIEW_W - cw) * 0.5;
  const cy = (VIEW_H - ch) * 0.5;
  drawCard(ctx, cx, cy, cw, ch, '#ffe282');

  ctx.textAlign = 'center';
  ctx.fillStyle = '#8ef5c8';
  ctx.font = '700 13px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(`CHAMBER ${world.stageIndex} CLEARED`, VIEW_W * 0.5, cy + 48);

  ctx.fillStyle = '#fff5d4';
  ctx.font = '900 36px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(world.stageInfo?.name?.toUpperCase() ?? 'COMPLETE', VIEW_W * 0.5, cy + 92);

  drawStatRow(ctx, cx + 64, cy + 148, cx + cw - 64, 'STAGE BONUS', `+${world.stageBonus.toLocaleString('en-US')}`, '#ffe078');
  drawStatRow(ctx, cx + 64, cy + 184, cx + cw - 64, 'TOTAL SCORE', world.score.toLocaleString('en-US'), '#ffffff');
  drawStatRow(ctx, cx + 64, cy + 220, cx + cw - 64, 'MAX COMBO', `×${Math.max(1, world.maxCombo)}`, '#8ae8ff');

  const bw = 250;
  const bx = (VIEW_W - bw) * 0.5;
  drawPrimaryButton(ctx, bx, cy + 258, bw, 52, `ENTER STAGE ${world.stageIndex + 1}`);
  hitboxes.push({ id: 'next', x: bx, y: cy + 258, w: bw, h: 52 });
  ctx.restore();
}

function drawResultsOverlay(ctx, world, hitboxes, isVictory) {
  ctx.save();
  ctx.fillStyle = isVictory ? 'rgba(6, 18, 28, 0.72)' : 'rgba(18, 6, 12, 0.74)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const cw = 540;
  const ch = 434;
  const cx = (VIEW_W - cw) * 0.5;
  const cy = (VIEW_H - ch) * 0.5;
  const accent = isVictory ? '#ffe282' : '#ff7b82';
  drawCard(ctx, cx, cy, cw, ch, accent);

  ctx.textAlign = 'center';
  ctx.fillStyle = isVictory ? '#8ef5c8' : '#ffb0b4';
  ctx.font = '700 13px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(isVictory ? 'HELIOS 9000 · CAMPAIGN COMPLETE' : 'CHAMBER BREACHED · RUN ENDED', VIEW_W * 0.5, cy + 44);

  ctx.fillStyle = '#fff6dc';
  ctx.font = '900 44px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(isVictory ? 'VICTORY!' : 'GAME OVER', VIEW_W * 0.5, cy + 94);

  // Grade medallion.
  const grade = getGrade(world);
  const gx = cx + 96;
  const gy = cy + 166;
  ctx.fillStyle = isVictory ? 'rgba(255, 210, 74, 0.22)' : 'rgba(255, 118, 126, 0.2)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(gx, gy, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff3c4';
  ctx.font = '900 38px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(grade, gx, gy + 2);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#b9d8ec';
  ctx.font = '700 11px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('RANK', gx, gy + 60);

  // Final score summary beside medallion.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(182, 224, 245, 0.78)';
  ctx.font = '700 12px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('FINAL SCORE', cx + 174, cy + 144);
  ctx.fillStyle = '#fff4c8';
  ctx.font = '900 46px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(world.score.toLocaleString('en-US'), cx + 174, cy + 190);
  ctx.fillStyle = '#8ee6ff';
  ctx.font = '700 13px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(`BEST: ${world.bestScore.toLocaleString('en-US')}   ·   STAGE ${world.stageIndex}`, cx + 174, cy + 216);

  // Detailed performance grid.
  const acc = world.shotsFired > 0 ? Math.round((world.scoringShots / world.shotsFired) * 100) : 0;
  const stats = [
    ['MAX COMBO', `×${Math.max(1, world.maxCombo)}`, '#ffcf6e'],
    ['BANK SHOTS', String(world.bankShots), '#ffe59c'],
    ['DROPPED', String(world.orbsDropped), '#74e4ff'],
    ['ACCURACY', `${acc}%`, '#8ef5c8'],
  ];
  const cellW = (cw - 88) / 4;
  stats.forEach(([label, val, col], idx) => {
    const sx = cx + 44 + idx * cellW + cellW * 0.5;
    ctx.textAlign = 'center';
    ctx.fillStyle = col;
    ctx.font = '800 24px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(val, sx, cy + 286);
    ctx.fillStyle = 'rgba(186, 220, 242, 0.75)';
    ctx.font = '700 10px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(label, sx, cy + 306);
  });

  // Action buttons.
  const bw = 212;
  const gap = 20;
  const bx1 = VIEW_W * 0.5 - bw - gap * 0.5;
  const bx2 = VIEW_W * 0.5 + gap * 0.5;
  const by = cy + 344;
  drawPrimaryButton(ctx, bx1, by, bw, 52, 'PLAY AGAIN [R]');
  drawSecondaryButton(ctx, bx2, by, bw, 52, 'TITLE MENU');
  hitboxes.push({ id: 'restart', x: bx1, y: by, w: bw, h: 52 });
  hitboxes.push({ id: 'menu', x: bx2, y: by, w: bw, h: 52 });
  ctx.restore();
}

function drawCard(ctx, x, y, w, h, borderColor) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 24);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, 'rgba(11, 26, 44, 0.94)');
  g.addColorStop(1, 'rgba(7, 15, 27, 0.96)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3;
  ctx.stroke();

  roundRect(ctx, x + 8, y + 8, w - 16, h - 16, 18);
  ctx.strokeStyle = 'rgba(255, 246, 214, 0.16)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawModeCard(ctx, x, y, w, h, title, desc, selected) {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = selected ? 'rgba(255, 210, 96, 0.2)' : 'rgba(18, 38, 58, 0.76)';
  ctx.fill();
  ctx.strokeStyle = selected ? '#ffe282' : 'rgba(160, 200, 224, 0.26)';
  ctx.lineWidth = selected ? 2.6 : 1.4;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = selected ? '#fff4c8' : '#d2e5f2';
  ctx.font = '800 18px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(title, x + w * 0.5, y + 32);
  ctx.fillStyle = selected ? '#ffe28a' : 'rgba(186, 216, 236, 0.72)';
  ctx.font = '600 12px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(desc, x + w * 0.5, y + 54);
}

function drawPrimaryButton(ctx, x, y, w, h, label) {
  roundRect(ctx, x, y, w, h, 14);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#ffe896');
  g.addColorStop(0.55, '#f5a623');
  g.addColorStop(1, '#c96214');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#fff5cf';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1d1208';
  ctx.font = '900 19px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(label, x + w * 0.5, y + h * 0.53);
  ctx.textBaseline = 'alphabetic';
}

function drawSecondaryButton(ctx, x, y, w, h, label) {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = 'rgba(22, 42, 64, 0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 198, 128, 0.6)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e8f4fc';
  ctx.font = '800 16px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(label, x + w * 0.5, y + h * 0.53);
  ctx.textBaseline = 'alphabetic';
}

function drawStatRow(ctx, lx, y, rx, label, value, color) {
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(186, 224, 245, 0.8)';
  ctx.font = '700 14px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(label, lx, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = color;
  ctx.font = '800 20px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(value, rx, y + 2);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
