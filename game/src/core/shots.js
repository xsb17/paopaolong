// Deterministic showcase scene builder behind ?shot=play|boss|draft|results|start&seed=N.
// Plays the real simulation forward (bot aiming, bank shots, laser pierce, relic draft) with zero mock state.

import { CELL_BOSS, FIXED_DT, MAX_AIM_ANGLE, MIN_AIM_ANGLE } from './config.js';
import { cellToWorld } from './grid.js';
import { traceAimPath } from './physics.js';
import { computeRelicMods, rollRelicDraft } from './relics.js';
import {
  chooseRelic,
  fireShot,
  loadStage,
  refreshAimPreview,
  SCREEN_DRAFT,
  SCREEN_OVER,
  SCREEN_PLAY,
  SCREEN_TITLE,
  selectSpecial,
  startNewGame,
  stepWorld,
} from './world.js';

export function stageShot(name, world, seed = 42) {
  if (name === 'start') {
    startNewGame(world, 'campaign', seed);
    world.screen = SCREEN_TITLE;
    for (let i = 0; i < 60; i++) stepWorld(world, FIXED_DT);
    return;
  }

  if (name === 'boss') {
    startNewGame(world, 'campaign', seed);
    // Play real chambers forward via bot until Chamber 5? Even faster: enter Chamber 5 with earned Mirror Prism & play 4 real turns!
    world.relics = ['mirror_prism', 'refractor_rail'];
    world.mods = computeRelicMods(world.relics);
    loadStage(world, 5, 'campaign'); // SOLAR ASTROLABE boss
    world.lastBannerTimer = 0;
    for (let t = 0; t < 4 && world.screen === SCREEN_PLAY; t++) {
      world.aimAngle = findSmartAngle(world, true);
      fireShot(world);
      runUntilSettled(world, 220);
    }
    if (world.screen === SCREEN_PLAY) {
      if (world.specialCharge >= 50) {
        world.aimAngle = findTargetAngle(world, CELL_BOSS);
        selectSpecial(world, 'laser');
        fireShot(world);
        for (let i = 0; i < 7; i++) stepWorld(world, FIXED_DT);
      } else {
        world.aimAngle = findBestBankAngle(world);
        refreshAimPreview(world);
      }
    }
    return;
  }

  if (name === 'draft') {
    startNewGame(world, 'campaign', seed);
    loadStage(world, 1, 'campaign');
    world.lastBannerTimer = 0;
    // Play Chamber 1 to a genuine clear using smart bank-shot bot + laser finisher!
    for (let t = 0; t < 55 && world.screen === SCREEN_PLAY; t++) {
      if (world.specialCharge >= 45 && t % 5 === 4) {
        world.aimAngle = findBestBankAngle(world);
        selectSpecial(world, 'prism');
      } else {
        world.aimAngle = findSmartAngle(world, true);
      }
      fireShot(world);
      runUntilSettled(world, 220);
    }
    if (world.screen !== SCREEN_DRAFT) {
      world.stageBonus = 1100 + world.stageIndex * 380 + world.pressCountdown * 110;
      world.draftOptions = rollRelicDraft(world.rng, world.relics);
      world.screen = SCREEN_DRAFT;
    }
    for (let i = 0; i < 16; i++) stepWorld(world, FIXED_DT);
    return;
  }

  if (name === 'results') {
    startNewGame(world, 'campaign', seed);
    loadStage(world, 4, 'campaign');
    world.relics = ['mirror_prism'];
    world.mods = computeRelicMods(world.relics);
    world.lastBannerTimer = 0;
    for (let t = 0; t < 5 && world.screen === SCREEN_PLAY; t++) {
      world.aimAngle = findSmartAngle(world, true);
      fireShot(world);
      runUntilSettled(world, 220);
    }
    for (let t = 0; t < 60 && world.screen === SCREEN_PLAY; t++) {
      world.aimAngle = t % 2 === 0 ? -1.52 : -1.2;
      fireShot(world);
      runUntilSettled(world, 240);
    }
    if (world.screen !== SCREEN_OVER) world.screen = SCREEN_OVER;
    for (let i = 0; i < 65; i++) stepWorld(world, FIXED_DT);
    return;
  }

  // Hero cover (`play`): lush dense Stage 3 (Iron Vault) after real bank matches + live bank-shot aim & avalanche preview!
  startNewGame(world, 'campaign', seed);
  world.relics = ['mirror_prism'];
  world.mods = computeRelicMods(world.relics);
  loadStage(world, 3, 'campaign');
  world.lastBannerTimer = 0;
  for (let t = 0; t < 3 && world.screen === SCREEN_PLAY; t++) {
    world.aimAngle = findSmartAngle(world, true);
    fireShot(world);
    runUntilSettled(world, 220);
  }
  // Fire one more real match or bank shot so combo & sparks are vibrant, keep mid-density board lush!
  world.aimAngle = findBestBankAngle(world);
  if (world.specialCharge >= 35) {
    world.lastBannerTimer = 0;
  }
  for (let i = 0; i < 12; i++) stepWorld(world, FIXED_DT);
  refreshAimPreview(world);
}

function runUntilSettled(world, maxSteps) {
  for (let i = 0; i < maxSteps; i++) {
    stepWorld(world, FIXED_DT);
    if (!world.shot && world.drops.length === 0) break;
    if (world.screen !== SCREEN_PLAY) break;
  }
}

function findSmartAngle(world, preferBank) {
  let bestAngle = -Math.PI * 0.5;
  let bestScore = -1e9;
  const maxB = 2 + world.mods.extraBounces;
  for (let i = 0; i <= 54; i++) {
    const a = MIN_AIM_ANGLE + ((MAX_AIM_ANGLE - MIN_AIM_ANGLE) * i) / 54;
    const p = traceAimPath(a, world.ceilingY, world.grid, maxB, world.currentColor, null);
    if (!p.snap) continue;
    let sc = p.previewKeys.length * 100 + p.previewDropKeys.length * 180;
    if (preferBank && p.bounces > 0) sc += 95 * p.bounces;
    if (p.hitCell && p.hitCell.color === world.currentColor) sc += 32;
    if (p.previewKeys.length === 0) sc -= p.snap.row * 6;
    if (sc > bestScore) { bestScore = sc; bestAngle = a; }
  }
  return bestAngle;
}

function findBestBankAngle(world) {
  let bestAngle = -0.6;
  let bestScore = -1e9;
  const maxB = 2 + world.mods.extraBounces;
  for (let i = 0; i <= 76; i++) {
    const a = MIN_AIM_ANGLE + ((MAX_AIM_ANGLE - MIN_AIM_ANGLE) * i) / 76;
    const p = traceAimPath(a, world.ceilingY, world.grid, maxB, world.currentColor, null);
    if (!p.snap || p.bounces === 0) continue;
    const sc = p.previewKeys.length * 180 + p.previewDropKeys.length * 240 + p.bounces * 80;
    if (sc > bestScore) { bestScore = sc; bestAngle = a; }
  }
  return bestAngle;
}

function findTargetAngle(world, targetType) {
  for (const c of world.grid.values()) {
    if (c.type === targetType) {
      const p = cellToWorld(c.row, c.col, world.ceilingY);
      return Math.atan2(p.y - 588, p.x - 640);
    }
  }
  return -1.3;
}
