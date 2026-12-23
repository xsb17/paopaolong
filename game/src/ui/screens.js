// Warm alabaster-ivory & bronze modal overlays: Title, Pick-1-of-3 Relic Draft, Pause, Victory, and Game Over.

import {
  GAME_SUBTITLE,
  SPECIAL_ORDER,
  SPECIALS,
  THEME,
  VIEW_H,
  VIEW_W,
} from '../core/config.js';
import { TOTAL_CAMPAIGN_STAGES } from '../core/levels.js';
import {
  getGrade,
  SCREEN_DRAFT,
  SCREEN_OVER,
  SCREEN_PAUSE,
  SCREEN_TITLE,
  SCREEN_VICTORY,
} from '../core/world.js';
import { drawRouteDots } from './hud.js';

export function drawScreenOverlay(ctx, world, sprites, hitboxes) {
  if (world.screen === SCREEN_TITLE) drawTitleScreen(ctx, world, sprites, hitboxes);
  else if (world.screen === SCREEN_DRAFT) drawDraftOverlay(ctx, world, hitboxes);
  else if (world.screen === SCREEN_PAUSE) drawPauseOverlay(ctx, hitboxes);
  else if (world.screen === SCREEN_VICTORY) drawResultsOverlay(ctx, world, hitboxes, true);
  else if (world.screen === SCREEN_OVER) drawResultsOverlay(ctx, world, hitboxes, false);
}

function drawTitleScreen(ctx, world, sprites, hitboxes) {
  ctx.save();
  ctx.fillStyle = 'rgba(236, 222, 192, 0.54)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Flanking floating jewel orbs echoing the observatory's palette.
  const orbs = [
    { x: 185, y: 195, s: sprites.colorOrbs[0], p: 0 },
    { x: 120, y: 380, s: sprites.specials.crown, p: 1.4 },
    { x: 235, y: 530, s: sprites.colorOrbs[3], p: 2.3 },
    { x: 1095, y: 195, s: sprites.colorOrbs[2], p: 0.7 },
    { x: 1160, y: 380, s: sprites.specials.prism, p: 1.9 },
    { x: 1045, y: 530, s: sprites.specials.bossIntact, p: 3.1 },
  ];
  for (const o of orbs) ctx.drawImage(o.s, o.x - 42, o.y + Math.sin(world.time * 1.8 + o.p) * 10 - 42, 84, 84);

  const cw = 710, ch = 510, cx = (VIEW_W - cw) * 0.5, cy = (VIEW_H - ch) * 0.5;
  drawCard(ctx, cx, cy, cw, ch, THEME.brass);

  ctx.textAlign = 'center';
  ctx.fillStyle = THEME.brassDark;
  ctx.font = '800 13px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(GAME_SUBTITLE, VIEW_W * 0.5, cy + 48);

  // Centered bold HELIOS 9000 wordmark.
  ctx.font = '900 58px "Bahnschrift", "Segoe UI", sans-serif';
  const wW = ctx.measureText('HELIOS').width;
  ctx.font = '900 74px "Bahnschrift", "Segoe UI", sans-serif';
  const wN = ctx.measureText('9000').width;
  const sx = VIEW_W * 0.5 - (wW + 22 + wN) * 0.5;
  ctx.textAlign = 'left'; ctx.fillStyle = THEME.ink;
  ctx.font = '900 58px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('HELIOS', sx, cy + 120);
  const ng = ctx.createLinearGradient(0, cy + 64, 0, cy + 128);
  ng.addColorStop(0, '#e39014'); ng.addColorStop(1, '#9c3e0c');
  ctx.fillStyle = ng; ctx.font = '900 74px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('9000', sx + wW + 22, cy + 126);

  ctx.textAlign = 'center'; ctx.fillStyle = THEME.inkMuted;
  ctx.font = '600 15px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('9 Chambers · 2 Bosses · 9 Trade-Off Relics · Elastic Bank-Shot Cascades', VIEW_W * 0.5, cy + 164);

  const mw = 250, mh = 74, my = cy + 190;
  const mx1 = VIEW_W * 0.5 - mw - 12, mx2 = VIEW_W * 0.5 + 12;
  drawModeCard(ctx, mx1, my, mw, mh, 'CAMPAIGN', `${TOTAL_CAMPAIGN_STAGES} Chambers · 2 Bosses`, world.mode === 'campaign');
  drawModeCard(ctx, mx2, my, mw, mh, 'ENDLESS', 'Scaling Waves & Relic Drafts', world.mode === 'endless');
  hitboxes.push({ id: 'mode:campaign', x: mx1, y: my, w: mw, h: mh });
  hitboxes.push({ id: 'mode:endless', x: mx2, y: my, w: mw, h: mh });

  const pw = 300, ph = 58, px = (VIEW_W - pw) * 0.5, py = cy + 290;
  drawPrimaryBtn(ctx, px, py, pw, ph, world.mode === 'campaign' ? 'LAUNCH CAMPAIGN' : 'LAUNCH ENDLESS');
  hitboxes.push({ id: 'play', x: px, y: py, w: pw, h: ph });

  const step = (cw - 84) / 4;
  SPECIAL_ORDER.forEach((id, i) => {
    const sp = SPECIALS[id], tx = cx + 42 + i * step + step * 0.5;
    ctx.fillStyle = sp.color; ctx.font = '800 12px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(`[${sp.key}] ${sp.short}`, tx, cy + 388);
    ctx.fillStyle = THEME.inkMuted; ctx.font = '600 10px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(sp.reward, tx, cy + 406);
  });

  ctx.fillStyle = THEME.brassDark; ctx.font = '700 11px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('MOUSE / ← → AIM   ·   CLICK / SPACE FIRE   ·   Q / RMB SWAP   ·   1–4 SPECIALS   ·   M MUTE', VIEW_W * 0.5, cy + 448);
  if (world.bestScore > 0) {
    ctx.fillStyle = '#a6540a'; ctx.font = '800 13px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(`HIGH SCORE  ·  ${world.bestScore.toLocaleString('en-US')}`, VIEW_W * 0.5, cy + 480);
  }
  ctx.restore();
}

/** Pick-1-of-3 Observatory Relic Draft shown after clearing each chamber. */
function drawDraftOverlay(ctx, world, hitboxes) {
  ctx.save();
  ctx.fillStyle = 'rgba(20, 26, 36, 0.58)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const cw = 820, ch = 492, cx = (VIEW_W - cw) * 0.5, cy = (VIEW_H - ch) * 0.5;
  drawCard(ctx, cx, cy, cw, ch, THEME.brass);

  ctx.textAlign = 'center';
  ctx.fillStyle = THEME.good;
  ctx.font = '800 13px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(`CHAMBER ${world.stageIndex} CLEARED  ·  BONUS +${world.stageBonus.toLocaleString('en-US')}  ·  SCORE ${world.score.toLocaleString('en-US')}`, VIEW_W * 0.5, cy + 44);

  ctx.fillStyle = THEME.ink;
  ctx.font = '900 36px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('CHOOSE 1 OF 3 RELICS', VIEW_W * 0.5, cy + 88);

  // Campaign progression track showing upcoming boss chambers.
  drawRouteDots(ctx, cx + 140, cy + 122, cw - 280, Math.min(TOTAL_CAMPAIGN_STAGES, world.stageIndex + 1));
  ctx.fillStyle = THEME.inkMuted; ctx.font = '700 11px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(`NEXT: CHAMBER ${world.stageIndex + 1}  (★ = BOSS AT 5 & 9)`, VIEW_W * 0.5, cy + 148);

  // 3 Relic tarot cards with crisp + Upside / − Trade-off.
  const cardW = 236, cardH = 264, gap = 22;
  const startX = VIEW_W * 0.5 - (cardW * 3 + gap * 2) * 0.5;
  const cardY = cy + 174;
  world.draftOptions.slice(0, 3).forEach((rel, idx) => {
    const rx = startX + idx * (cardW + gap);
    roundRect(ctx, rx, cardY, cardW, cardH, 16);
    ctx.fillStyle = '#fffaf0'; ctx.fill();
    ctx.strokeStyle = rel.color; ctx.lineWidth = 2.6; ctx.stroke();

    // Key badge.
    roundRect(ctx, rx + 14, cardY + 14, 28, 28, 7);
    ctx.fillStyle = rel.color; ctx.fill();
    ctx.fillStyle = '#fff8ea'; ctx.font = '900 14px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(idx + 1), rx + 28, cardY + 28.5);
    ctx.textBaseline = 'alphabetic';

    // Medallion icon.
    ctx.fillStyle = hexAlpha(rel.color, 0.14);
    ctx.beginPath(); ctx.arc(rx + cardW * 0.5, cardY + 84, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rel.color; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = rel.color; ctx.font = '900 32px "Segoe UI Symbol", "Bahnschrift", sans-serif';
    ctx.textBaseline = 'middle'; ctx.fillText(rel.icon, rx + cardW * 0.5, cardY + 86);
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = THEME.ink; ctx.font = '900 19px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(rel.name, rx + cardW * 0.5, cardY + 142);

    ctx.fillStyle = THEME.good; ctx.font = '700 12px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(`+ ${rel.reward}`, rx + cardW * 0.5, cardY + 178);
    ctx.fillStyle = THEME.risk; ctx.font = '700 12px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(`− ${rel.risk}`, rx + cardW * 0.5, cardY + 202);

    roundRect(ctx, rx + 36, cardY + 218, cardW - 72, 32, 10);
    ctx.fillStyle = rel.color; ctx.fill();
    ctx.fillStyle = '#fffaf0'; ctx.font = '800 12px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.textBaseline = 'middle'; ctx.fillText(`SELECT [${idx + 1}]`, rx + cardW * 0.5, cardY + 235);
    ctx.textBaseline = 'alphabetic';

    hitboxes.push({ id: `relic:${idx}`, x: rx, y: cardY, w: cardW, h: cardH });
  });

  ctx.fillStyle = THEME.brassDark; ctx.font = '700 12px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('Every relic pairs a mechanical boost with a clear trade-off  ·  Press 1, 2, or 3', VIEW_W * 0.5, cy + 464);
  ctx.restore();
}

function drawPauseOverlay(ctx, hitboxes) {
  ctx.save();
  ctx.fillStyle = 'rgba(20, 26, 36, 0.56)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cw = 390, ch = 290, cx = (VIEW_W - cw) * 0.5, cy = (VIEW_H - ch) * 0.5;
  drawCard(ctx, cx, cy, cw, ch, THEME.brass);
  ctx.textAlign = 'center'; ctx.fillStyle = THEME.ink;
  ctx.font = '900 34px "Bahnschrift", "Segoe UI", sans-serif'; ctx.fillText('PAUSED', VIEW_W * 0.5, cy + 62);
  const bw = 240, bx = (VIEW_W - bw) * 0.5;
  drawPrimaryBtn(ctx, bx, cy + 100, bw, 48, 'RESUME [P]');
  drawSecondaryBtn(ctx, bx, cy + 160, bw, 44, 'RESTART [R]');
  drawSecondaryBtn(ctx, bx, cy + 216, bw, 44, 'TITLE MENU');
  hitboxes.push({ id: 'resume', x: bx, y: cy + 100, w: bw, h: 48 });
  hitboxes.push({ id: 'restart', x: bx, y: cy + 160, w: bw, h: 44 });
  hitboxes.push({ id: 'menu', x: bx, y: cy + 216, w: bw, h: 44 });
  ctx.restore();
}

function drawResultsOverlay(ctx, world, hitboxes, isVictory) {
  ctx.save();
  ctx.fillStyle = isVictory ? 'rgba(20, 28, 36, 0.58)' : 'rgba(38, 18, 16, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const cw = 580, ch = 466, cx = (VIEW_W - cw) * 0.5, cy = (VIEW_H - ch) * 0.5;
  const accent = isVictory ? THEME.brass : THEME.risk;
  drawCard(ctx, cx, cy, cw, ch, accent);

  ctx.textAlign = 'center';
  ctx.fillStyle = isVictory ? THEME.good : THEME.risk;
  ctx.font = '800 13px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(isVictory ? 'HELIOS 9000 · ALL 9 CHAMBERS CONQUERED' : 'CHAMBER BREACHED · RUN ENDED', VIEW_W * 0.5, cy + 42);

  ctx.fillStyle = THEME.ink; ctx.font = '900 44px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(isVictory ? 'VICTORY!' : 'GAME OVER', VIEW_W * 0.5, cy + 92);

  drawRouteDots(ctx, cx + 110, cy + 118, cw - 220, world.stageIndex);

  const grade = getGrade(world);
  const gx = cx + 108, gy = cy + 194;
  ctx.fillStyle = hexAlpha(accent, 0.16); ctx.strokeStyle = accent; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.arc(gx, gy, 44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = THEME.ink; ctx.font = '900 38px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textBaseline = 'middle'; ctx.fillText(grade, gx, gy + 2); ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = THEME.inkMuted; ctx.font = '800 11px "Bahnschrift", "Segoe UI", sans-serif'; ctx.fillText('RANK', gx, gy + 60);

  ctx.textAlign = 'left';
  ctx.fillStyle = THEME.inkMuted; ctx.font = '800 12px "Bahnschrift", "Segoe UI", sans-serif'; ctx.fillText('FINAL SCORE', cx + 188, cy + 170);
  ctx.fillStyle = THEME.ink; ctx.font = '900 46px "Bahnschrift", "Segoe UI", sans-serif'; ctx.fillText(world.score.toLocaleString('en-US'), cx + 188, cy + 216);
  ctx.fillStyle = THEME.accent; ctx.font = '800 13px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(`BEST: ${world.bestScore.toLocaleString('en-US')}   ·   CHAMBER ${world.stageIndex}/${TOTAL_CAMPAIGN_STAGES}   ·   ${world.relics.length} ${world.relics.length === 1 ? 'RELIC' : 'RELICS'}`, cx + 188, cy + 242);

  const acc = world.shotsFired > 0 ? Math.round((world.scoringShots / world.shotsFired) * 100) : 0;
  const stats = [
    ['MAX COMBO', `×${Math.max(1, world.maxCombo)}`, '#b8680a'],
    ['BANK SHOTS', String(world.bankShots), '#9e6b06'],
    ['DROPPED', String(world.orbsDropped), THEME.accent],
    ['ACCURACY', `${acc}%`, THEME.good],
  ];
  const cellW = (cw - 88) / 4;
  stats.forEach(([label, val, col], idx) => {
    const sx = cx + 44 + idx * cellW + cellW * 0.5;
    ctx.textAlign = 'center';
    ctx.fillStyle = col; ctx.font = '900 24px "Bahnschrift", "Segoe UI", sans-serif'; ctx.fillText(val, sx, cy + 312);
    ctx.fillStyle = THEME.inkMuted; ctx.font = '800 10px "Bahnschrift", "Segoe UI", sans-serif'; ctx.fillText(label, sx, cy + 332);
  });

  const bw = 220, gap = 20, bx1 = VIEW_W * 0.5 - bw - gap * 0.5, bx2 = VIEW_W * 0.5 + gap * 0.5, by = cy + 372;
  drawPrimaryBtn(ctx, bx1, by, bw, 52, 'PLAY AGAIN [R]');
  drawSecondaryBtn(ctx, bx2, by, bw, 52, 'TITLE MENU');
  hitboxes.push({ id: 'restart', x: bx1, y: by, w: bw, h: 52 });
  hitboxes.push({ id: 'menu', x: bx2, y: by, w: bw, h: 52 });
  ctx.restore();
}

function drawCard(ctx, x, y, w, h, border) {
  ctx.save();
  roundRect(ctx, x + 4, y + 8, w, h, 24);
  ctx.fillStyle = 'rgba(42, 28, 12, 0.24)'; ctx.fill();
  roundRect(ctx, x, y, w, h, 24);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#faf4e6'); g.addColorStop(1, '#e8d8b8');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = border; ctx.lineWidth = 3.2; ctx.stroke();
  roundRect(ctx, x + 9, y + 9, w - 18, h - 18, 18);
  ctx.strokeStyle = 'rgba(138, 102, 48, 0.24)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.restore();
}

function drawModeCard(ctx, x, y, w, h, title, desc, selected) {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = selected ? '#fff1cc' : '#ede2ca'; ctx.fill();
  ctx.strokeStyle = selected ? '#c47208' : 'rgba(138,102,48,0.34)';
  ctx.lineWidth = selected ? 2.6 : 1.4; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = THEME.ink; ctx.font = '800 18px "Bahnschrift", "Segoe UI", sans-serif'; ctx.fillText(title, x + w * 0.5, y + 32);
  ctx.fillStyle = selected ? '#a85a08' : THEME.inkMuted; ctx.font = '600 12px "Bahnschrift", "Segoe UI", sans-serif'; ctx.fillText(desc, x + w * 0.5, y + 54);
}

function drawPrimaryBtn(ctx, x, y, w, h, label) {
  roundRect(ctx, x, y, w, h, 14);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#f5c24a'); g.addColorStop(1, '#c46010');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#7c3906'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fffaf0'; ctx.font = '900 18px "Bahnschrift", "Segoe UI", sans-serif'; ctx.fillText(label, x + w * 0.5, y + h * 0.53);
  ctx.textBaseline = 'alphabetic';
}

function drawSecondaryBtn(ctx, x, y, w, h, label) {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = '#f8f1e2'; ctx.fill();
  ctx.strokeStyle = THEME.brass; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = THEME.ink; ctx.font = '800 16px "Bahnschrift", "Segoe UI", sans-serif'; ctx.fillText(label, x + w * 0.5, y + h * 0.53);
  ctx.textBaseline = 'alphabetic';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function hexAlpha(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
