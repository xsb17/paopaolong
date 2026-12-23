// Warm alabaster-ivory architectural HUD panels for HELIOS 9000 v2.
// Displays score, 9-chamber boss route, active relics, Overdrive 9000, and Tactical Arsenal trade-offs.

import { isMuted } from '../audio/audio.js';
import {
  OVERDRIVE_MAX,
  SPECIAL_MAX,
  SPECIAL_ORDER,
  SPECIALS,
  THEME,
  VIEW_W,
} from '../core/config.js';
import { countRemovableOrbs } from '../core/grid.js';
import { TOTAL_CAMPAIGN_STAGES } from '../core/levels.js';
import { effectiveSpecialCost, getRelic } from '../core/relics.js';
import { SCREEN_PLAY } from '../core/world.js';

export function drawLeftWing(ctx, world) {
  const x = 32, w = 300;
  ctx.save();

  // Brand emblem plaque with big iconic number 9000.
  drawIvoryPanel(ctx, x, 28, w, 114);
  ctx.fillStyle = THEME.ink;
  ctx.font = '900 28px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HELIOS', x + w * 0.5, 64);
  const numGrad = ctx.createLinearGradient(0, 68, 0, 112);
  numGrad.addColorStop(0, '#d88212'); numGrad.addColorStop(1, '#8c3d0c');
  ctx.fillStyle = numGrad;
  ctx.font = '900 46px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('9000', x + w * 0.5, 108);
  ctx.fillStyle = THEME.inkMuted;
  ctx.font = '700 10px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(world.mode === 'endless' ? 'ENDLESS OBSERVATORY' : '9 CHAMBERS · 2 BOSSES · RELICS', x + w * 0.5, 128);

  // Score, Best, Combo panel.
  drawIvoryPanel(ctx, x, 154, w, 134);
  drawLV(ctx, x + 20, 180, 'SCORE', world.score.toLocaleString('en-US'), THEME.ink, 34);
  drawLV(ctx, x + 20, 240, 'BEST', world.bestScore.toLocaleString('en-US'), THEME.accent, 21);
  drawLV(ctx, x + w - 20, 240, 'COMBO', `×${Math.max(1, world.combo)}`, world.combo >= 3 ? '#c4680c' : THEME.inkMuted, 21, 'right');

  // Chamber progress & 9-node mini boss route strip.
  const remain = countRemovableOrbs(world.grid);
  drawIvoryPanel(ctx, x, 300, w, 146);
  ctx.textAlign = 'left'; ctx.fillStyle = THEME.brassDark;
  ctx.font = '700 11px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(world.mode === 'campaign' ? `CHAMBER ${world.stageIndex}/${TOTAL_CAMPAIGN_STAGES} · ${world.stageInfo?.sector ?? ''}` : `ENDLESS WAVE ${world.stageIndex}`, x + 20, 326);
  ctx.fillStyle = THEME.ink; ctx.font = '800 19px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(world.stageInfo?.name ?? '', x + 20, 351);

  drawRouteDots(ctx, x + 24, 370, w - 48, world.stageIndex);

  ctx.fillStyle = THEME.inkMuted; ctx.font = '700 11px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'left'; ctx.fillText(world.stageInfo?.boss ? `SEALS: ${world.bossSealsLeft}/${world.bossSealsTotal}` : `ORBS LEFT: ${remain}`, x + 20, 405);
  ctx.textAlign = 'right'; ctx.fillText(world.cryoShotsLeft > 0 ? `FROZEN ${world.cryoShotsLeft}` : `PRESS IN ${world.pressCountdown}`, x + w - 20, 405);
  drawBar(ctx, x + 20, 416, w - 40, 12, Math.max(0.06, Math.min(1, 1 - remain / Math.max(1, world.stageInitialOrbs))), '#129968', '#3be0a0');

  // Overdrive 9000 solar meter.
  drawIvoryPanel(ctx, x, 458, w, 90);
  ctx.textAlign = 'left'; ctx.fillStyle = world.overdriveTimer > 0 ? '#a85305' : THEME.ink;
  ctx.font = '700 12px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(world.overdriveTimer > 0 ? `OVERDRIVE ×2 · ${world.overdriveTimer.toFixed(1)}s` : 'OVERDRIVE 9000 CORE', x + 20, 484);
  drawBar(ctx, x + 20, 496, w - 40, 16, world.overdrive / OVERDRIVE_MAX, '#d96e14', '#ffb82e');
  ctx.fillStyle = THEME.inkMuted; ctx.font = '600 10px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('Bank shots & combos fill core → ×2 score', x + 20, 532);

  // Owned Relics strip + key stats.
  drawIvoryPanel(ctx, x, 560, w, 134);
  ctx.textAlign = 'left'; ctx.fillStyle = THEME.brassDark; ctx.font = '700 11px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(`ACTIVE RELICS (${world.relics.length})`, x + 20, 586);
  if (world.relics.length === 0) {
    ctx.fillStyle = THEME.inkMuted; ctx.font = '500 11px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText('Clear a chamber to draft 1 of 3 relics', x + 20, 608);
  } else {
    let rx = x + 20;
    for (const id of world.relics.slice(0, 4)) {
      const rel = getRelic(id); if (!rel) continue;
      pill(ctx, rx, 594, 62, 24, 6, '#f9f2e4', rel.color);
      ctx.fillStyle = rel.color; ctx.font = '800 10px "Bahnschrift", "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.fillText(`${rel.icon} ${rel.name.split(' ')[0]}`, rx + 31, 610);
      rx += 66;
    }
  }
  drawMiniStat(ctx, x + 56, 656, 'BANKS', String(world.bankShots), '#b8680a');
  drawMiniStat(ctx, x + 150, 656, 'DROPS', String(world.orbsDropped), '#12709e');
  drawMiniStat(ctx, x + 244, 656, 'CROWNS', String(world.crownsClaimed), '#9e6b06');
  ctx.restore();
}

export function drawRightWing(ctx, world, hitboxes) {
  const x = VIEW_W - 332, w = 300;
  ctx.save();

  drawIvoryPanel(ctx, x, 28, w, 474);
  ctx.textAlign = 'left'; ctx.fillStyle = THEME.ink;
  ctx.font = '800 14px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('TACTICAL ARSENAL', x + 20, 56);
  ctx.textAlign = 'right'; ctx.fillStyle = THEME.accent;
  ctx.fillText(`${Math.floor(world.specialCharge)}%`, x + w - 20, 56);
  drawBar(ctx, x + 20, 68, w - 40, 12, world.specialCharge / SPECIAL_MAX, '#127aa8', '#3dd2f5');

  let cy = 94;
  for (const id of SPECIAL_ORDER) {
    const sp = SPECIALS[id];
    const cost = effectiveSpecialCost(sp, world.mods);
    const ready = world.specialCharge >= cost;
    const active = world.equippedSpecial === id;
    const h = 88;
    pill(ctx, x + 16, cy, w - 32, h, 12, active ? '#fff1cc' : ready ? '#fbf5e8' : '#e6dac1', active ? '#c47208' : ready ? sp.color : 'rgba(110,85,52,0.28)', active ? 2.5 : 1.5);

    pill(ctx, x + 28, cy + 12, 26, 26, 6, ready ? sp.color : '#a69882', 'transparent', 0);
    ctx.fillStyle = '#fff9ee'; ctx.font = '800 14px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(sp.key, x + 41, cy + 25.5);

    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = ready ? THEME.ink : THEME.inkMuted;
    ctx.font = '800 15px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(sp.name, x + 64, cy + 29);
    ctx.textAlign = 'right';
    ctx.fillStyle = active ? '#b85c08' : ready ? THEME.brassDark : THEME.inkMuted;
    ctx.font = '800 12px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(active ? 'ARMED' : `${cost}%`, x + w - 28, cy + 28);

    ctx.textAlign = 'left';
    ctx.fillStyle = ready ? THEME.good : 'rgba(15,124,84,0.52)';
    ctx.font = '700 11px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText(`+ ${sp.reward}`, x + 28, cy + 54);
    ctx.fillStyle = ready ? THEME.risk : 'rgba(173,53,41,0.52)';
    ctx.fillText(`− ${sp.risk}`, x + 28, cy + 72);

    if (world.screen === SCREEN_PLAY) hitboxes.push({ id: `special:${id}`, x: x + 16, y: cy, w: w - 32, h });
    cy += h + 10;
  }

  // Controls & quick action strip.
  drawIvoryPanel(ctx, x, 514, w, 180);
  ctx.textAlign = 'left'; ctx.fillStyle = THEME.brassDark;
  ctx.font = '800 12px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('CONTROLS', x + 20, 540);
  let ly = 564;
  for (const [k, v] of [['MOUSE / ← →', 'Aim (+ Shift micro)'], ['CLICK / SPACE', 'Fire orb'], ['Q / E / RMB', 'Swap next orb'], ['1 – 4', 'Special orb']]) {
    ctx.fillStyle = THEME.ink; ctx.font = '700 11px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.textAlign = 'left'; ctx.fillText(k, x + 20, ly);
    ctx.fillStyle = THEME.inkMuted; ctx.font = '600 11px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.textAlign = 'right'; ctx.fillText(v, x + w - 20, ly);
    ly += 20;
  }

  const by = 644, bw = 82;
  drawMiniBtn(ctx, x + 20, by, bw, 34, isMuted() ? 'MUTED' : 'SFX ON', isMuted() ? '#857766' : THEME.good);
  drawMiniBtn(ctx, x + 109, by, bw, 34, 'PAUSE', THEME.brass);
  drawMiniBtn(ctx, x + 198, by, bw, 34, 'RETRY', THEME.risk);
  hitboxes.push({ id: 'mute', x: x + 20, y: by, w: bw, h: 34 });
  hitboxes.push({ id: 'pause', x: x + 109, y: by, w: bw, h: 34 });
  hitboxes.push({ id: 'restart', x: x + 198, y: by, w: bw, h: 34 });
  ctx.restore();
}

export function drawRouteDots(ctx, x, y, w, currentStage) {
  const step = w / (TOTAL_CAMPAIGN_STAGES - 1);
  ctx.strokeStyle = 'rgba(138, 102, 52, 0.38)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
  for (let i = 1; i <= TOTAL_CAMPAIGN_STAGES; i++) {
    const px = x + (i - 1) * step;
    const isBoss = i === 5 || i === 9;
    const done = i < currentStage;
    const active = i === currentStage;
    ctx.fillStyle = done ? THEME.good : active ? '#e08916' : '#e6d8be';
    ctx.strokeStyle = isBoss ? '#9c3412' : THEME.brass;
    ctx.lineWidth = active || isBoss ? 2.2 : 1.4;
    ctx.beginPath(); ctx.arc(px, y, isBoss ? 8 : active ? 7 : 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (isBoss) {
      ctx.fillStyle = active || done ? '#fff8e8' : '#7a2c12';
      ctx.font = '800 8px "Bahnschrift", "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('★', px, y + 0.5);
      ctx.textBaseline = 'alphabetic';
    }
  }
}

export function drawIvoryPanel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(92, 66, 30, 0.14)';
  pill(ctx, x + 2, y + 4, w, h, 16, 'rgba(92,66,30,0.14)', 'transparent', 0);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, THEME.ivoryTop); g.addColorStop(1, THEME.ivoryBot);
  pill(ctx, x, y, w, h, 16, g, 'rgba(168, 120, 48, 0.62)', 1.8);
  ctx.restore();
}

function drawLV(ctx, x, y, label, val, color, size, align = 'left') {
  ctx.textAlign = align;
  ctx.fillStyle = THEME.inkMuted; ctx.font = '700 11px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = color; ctx.font = `900 ${size}px "Bahnschrift", "Segoe UI", sans-serif`;
  ctx.fillText(val, x, y + size - 1);
}

function drawMiniStat(ctx, cx, cy, label, value, color) {
  ctx.textAlign = 'center';
  ctx.fillStyle = color; ctx.font = '900 22px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(value, cx, cy);
  ctx.fillStyle = THEME.inkMuted; ctx.font = '700 9px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(label, cx, cy + 16);
}

function drawBar(ctx, x, y, w, h, ratio, c1, c2) {
  pill(ctx, x, y, w, h, h * 0.5, 'rgba(120, 92, 54, 0.22)', 'transparent', 0);
  const fw = Math.max(0, Math.min(1, ratio)) * w;
  if (fw > 2) {
    const g = ctx.createLinearGradient(x, y, x + fw, y);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    pill(ctx, x, y, fw, h, h * 0.5, g, 'transparent', 0);
  }
}

function drawMiniBtn(ctx, x, y, w, h, label, color) {
  pill(ctx, x, y, w, h, 8, '#fbf4e6', color, 1.8);
  ctx.fillStyle = THEME.ink; ctx.font = '800 11px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x + w * 0.5, y + h * 0.54);
  ctx.textBaseline = 'alphabetic';
}

function pill(ctx, x, y, w, h, r, fill, stroke, lw = 1.5) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y); ctx.lineTo(x + w - rad, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad); ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad); ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (lw > 0 && stroke !== 'transparent') { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
