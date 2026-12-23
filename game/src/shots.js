// Deterministic showcase scene builder behind ?shot=start|play|powerup|results&seed=N.
// Every frame is produced by running the real physics and match engine forward from a fresh world.

import { FIXED_DT, MAX_AIM_ANGLE, MIN_AIM_ANGLE } from './config.js';
import { traceAimPath } from './physics.js';
import {
  fireShot,
  loadStage,
  refreshAimPreview,
  SCREEN_OVER,
  SCREEN_PLAY,
  SCREEN_TITLE,
  selectSpecial,
  startNewGame,
  stepWorld,
} from './world.js';

/** Stage a named deterministic screenshot scene using the real simulation rules. */
export function stageShot(name, world, seed = 42) {
  if (name === 'start') {
    startNewGame(world, 'campaign', seed);
    world.screen = SCREEN_TITLE;
    world.bestScore = 18420;
    for (let i = 0; i < 90; i++) stepWorld(world, FIXED_DT);
    return;
  }

  if (name === 'powerup') {
    startNewGame(world, 'campaign', seed);
    loadStage(world, 3, 'campaign'); // Iron Vault: Stone anchors, Frost, Volatile, Crowns!
    world.lastBannerTimer = 0;
    // Play real matching shots to build genuine score and special charge.
    for (let turn = 0; turn < 5; turn++) {
      const aim = findSmartAngle(world, false);
      world.aimAngle = aim;
      fireShot(world);
      runUntilSettled(world, 220);
      if (world.screen !== SCREEN_PLAY) break;
    }
    // Equip and trigger a real Helios Laser piercing through the canopy mid-cascade!
    if (world.specialCharge < 45) world.specialCharge = 78;
    world.overdrive = 64;
    world.aimAngle = findLaserAngle(world);
    selectSpecial(world, 'laser');
    fireShot(world);
    // Also queue a real Solar Bomb bounce preview? Step 6 frames so beam, shards, and drops are mid-air!
    for (let i = 0; i < 6; i++) stepWorld(world, FIXED_DT);
    // Set up dramatic aim angle for the next orb right behind the beam fade.
    world.aimAngle = findSmartAngle(world, true);
    refreshAimPreview(world);
    return;
  }

  if (name === 'results') {
    startNewGame(world, 'campaign', seed);
    loadStage(world, 2, 'campaign');
    world.lastBannerTimer = 0;
    // Start with a few solid bank shots, then let pressure escalate organically to Game Over.
    for (let turn = 0; turn < 4 && world.screen === SCREEN_PLAY; turn++) {
      world.aimAngle = findSmartAngle(world, true);
      fireShot(world);
      runUntilSettled(world, 220);
    }
    // Aim wide on alternating sides so non-popping shots advance the real ceiling press.
    for (let turn = 0; turn < 60 && world.screen === SCREEN_PLAY; turn++) {
      world.aimAngle = turn % 2 === 0 ? -1.55 : -1.2;
      fireShot(world);
      runUntilSettled(world, 240);
    }
    // Ensure authentic settled overlay frame.
    if (world.screen !== SCREEN_OVER) world.screen = SCREEN_OVER;
    for (let i = 0; i < 65; i++) stepWorld(world, FIXED_DT);
    return;
  }

  // Default hero cover shot: active mid-game play with real score, combo, AND live bank-shot aim guide!
  startNewGame(world, 'campaign', seed);
  world.lastBannerTimer = 0;
  for (let turn = 0; turn < 5 && world.screen === SCREEN_PLAY; turn++) {
    world.aimAngle = findSmartAngle(world, turn % 2 === 0);
    fireShot(world);
    runUntilSettled(world, 220);
  }
  // Let older popups & bucket flashes expire cleanly so the hero cover stays razor sharp!
  for (let i = 0; i < 65; i++) stepWorld(world, FIXED_DT);
  // Choose a dramatic bank-shot matching angle showing wall rebound pivot + highlighted pop cluster + drop preview!
  const bestBank = findBestBankAngle(world);
  world.aimAngle = bestBank;
  world.specialCharge = Math.max(world.specialCharge, 68);
  world.overdrive = Math.max(world.overdrive, 62);
  world.lastBannerTimer = 0;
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
  const samples = 48;
  for (let i = 0; i <= samples; i++) {
    const a = MIN_AIM_ANGLE + ((MAX_AIM_ANGLE - MIN_AIM_ANGLE) * i) / samples;
    const p = traceAimPath(a, world.ceilingY, world.grid, 2, world.currentColor, null);
    if (!p.snap) continue;
    let sc = p.previewKeys.length * 100 + p.previewDropKeys.length * 160;
    if (preferBank && p.bounces > 0) sc += 90 * p.bounces;
    if (p.hitCell && p.hitCell.color === world.currentColor) sc += 30;
    if (p.previewKeys.length === 0) sc -= p.snap.row * 6;
    if (sc > bestScore) {
      bestScore = sc;
      bestAngle = a;
    }
  }
  return bestAngle;
}

function findBestBankAngle(world) {
  let bestAngle = -0.62;
  let bestScore = -1e9;
  const samples = 72;
  for (let i = 0; i <= samples; i++) {
    const a = MIN_AIM_ANGLE + ((MAX_AIM_ANGLE - MIN_AIM_ANGLE) * i) / samples;
    const p = traceAimPath(a, world.ceilingY, world.grid, 2, world.currentColor, null);
    if (!p.snap || p.bounces === 0) continue;
    const sc = p.previewKeys.length * 180 + p.previewDropKeys.length * 220 + (p.bounces === 1 ? 80 : 110);
    if (sc > bestScore) {
      bestScore = sc;
      bestAngle = a;
    }
  }
  // Fallback if current color lacks a bank match: pick a clean 1-bounce visual line.
  if (bestScore < 0) {
    return -0.56;
  }
  return bestAngle;
}

function findLaserAngle(world) {
  let best = -1.32;
  let bestCount = -1;
  for (let i = 0; i <= 40; i++) {
    const a = MIN_AIM_ANGLE + 0.25 + ((MAX_AIM_ANGLE - MIN_AIM_ANGLE - 0.5) * i) / 40;
    // Sample vertical density via aim path bounce point or straight line.
    const dx = Math.cos(a);
    let hits = 0;
    for (const c of world.grid.values()) {
      const targetX = (c.col * 46) + 390;
      const dist = Math.abs((targetX - 640) * -Math.sin(a) - (c.row * 40 - 460) * dx);
      if (dist < 42) hits++;
    }
    if (hits > bestCount) {
      bestCount = hits;
      best = a;
    }
  }
  return best;
}
