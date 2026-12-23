// Core simulation state machine for HELIOS 9000 v2.
// Drives 9 chambers, 2 named bosses, pick-1-of-3 relic drafts, special orbs, Overdrive 9000, and win/lose.

import {
  AIM_KEY_SPEED,
  AIM_MICRO_SCALE,
  CANNON_X,
  CANNON_Y,
  CELL_BOSS,
  CELL_CROWN,
  CELL_DY,
  CELL_NORMAL,
  CELL_PRISM,
  CELL_STONE,
  CELL_VOLATILE,
  CHAMBER_Y,
  CHARGE,
  CRYO_LOCK_SHOTS,
  DANGER_Y,
  MAX_AIM_ANGLE,
  MIN_AIM_ANGLE,
  ORB_COLORS,
  OVERDRIVE_DURATION,
  OVERDRIVE_MAX,
  PRESS_SHOTS_BASE,
  SCORE,
  SHOT_SPEED,
  SPECIAL_MAX,
  SPECIALS,
  STORAGE_KEY_BEST,
} from './config.js';
import {
  cellKey,
  cellToWorld,
  countBossSeals,
  countRemovableOrbs,
  findColorCluster,
  findFloatingCells,
  lowestOrbY,
  remainingColors,
  worldToNearestEmptyCell,
} from './grid.js';
import { buildStageCells, makeCell, TOTAL_CAMPAIGN_STAGES } from './levels.js';
import {
  applyImpactRipple,
  stepFallingDrops,
  stepOrbRipples,
  stepProjectile,
  traceAimPath,
  traceLaserPath,
} from './physics.js';
import {
  collectBombTargets,
  collectPrismTargets,
  collectVolatileBlast,
  convertPrismNeighbors,
  damageAdjacentHazards,
} from './powerups.js';
import { createRng } from './random.js';
import { computeRelicMods, effectiveSpecialCost, rollRelicDraft } from './relics.js';
import { createFeel, pulseFlash, stepFeel, triggerHitstop, triggerShake } from '../render/feel.js';
import {
  clearEffects,
  createEffects,
  spawnConfetti,
  spawnLaserBeam,
  spawnPopBurst,
  spawnPopup,
  spawnShockwave,
  spawnWallBounceSparks,
  stepEffects,
} from '../render/particles.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_DRAFT = 'draft';
export const SCREEN_VICTORY = 'victory';
export const SCREEN_OVER = 'over';

export function createWorld(seed = 1, audioHooks = {}) {
  const s = {
    seed,
    rng: createRng(seed),
    audio: audioHooks,
    screen: SCREEN_TITLE,
    mode: 'campaign',
    stageIndex: 1,
    stageInfo: null,
    stageInitialOrbs: 1,
    bossSealsLeft: 0,
    bossSealsTotal: 0,
    grid: new Map(),
    drops: [],
    shot: null,
    fx: createEffects(),
    feel: createFeel(),
    ceilingY: CHAMBER_Y + 30,
    ceilingTargetY: CHAMBER_Y + 30,
    pressRows: 0,
    pressCountdown: PRESS_SHOTS_BASE,
    pressMax: PRESS_SHOTS_BASE,
    cryoShotsLeft: 0,
    aimAngle: -Math.PI * 0.5,
    currentColor: 0,
    nextColor: 1,
    equippedSpecial: null,
    relics: [],
    mods: computeRelicMods([]),
    draftOptions: [],
    bufferedFire: 0,
    score: 0,
    bestScore: loadBestScore(),
    combo: 0,
    maxCombo: 0,
    shotsFired: 0,
    scoringShots: 0,
    bankShots: 0,
    orbsPopped: 0,
    orbsDropped: 0,
    crownsClaimed: 0,
    specialCharge: 50,
    overdrive: 0,
    overdriveTimer: 0,
    time: 0,
    dangerLevel: 0,
    dangerPulseTimer: 0,
    stageBonus: 0,
    bucketFlash: [0, 0, 0, 0, 0, 0, 0],
    aimCache: null,
    lastBanner: '',
    lastBannerTimer: 0,
  };
  loadStage(s, 1, 'campaign');
  s.screen = SCREEN_TITLE;
  return s;
}

export function startNewGame(s, mode = 'campaign', seed = null) {
  if (seed !== null) {
    s.seed = seed;
    s.rng = createRng(seed);
  }
  s.mode = mode;
  s.relics = [];
  s.mods = computeRelicMods([]);
  s.draftOptions = [];
  s.score = 0;
  s.combo = 0;
  s.maxCombo = 0;
  s.shotsFired = 0;
  s.scoringShots = 0;
  s.bankShots = 0;
  s.orbsPopped = 0;
  s.orbsDropped = 0;
  s.crownsClaimed = 0;
  s.specialCharge = 50;
  s.overdrive = 0;
  s.overdriveTimer = 0;
  s.equippedSpecial = null;
  s.bufferedFire = 0;
  s.screen = SCREEN_PLAY;
  loadStage(s, 1, mode);
  s.audio.uiClick?.();
}

export function chooseRelic(s, index) {
  if (s.screen !== SCREEN_DRAFT) return false;
  const relic = s.draftOptions[index];
  if (!relic) return false;
  if (!s.relics.includes(relic.id)) s.relics.push(relic.id);
  s.mods = computeRelicMods(s.relics);
  s.draftOptions = [];
  s.specialCharge = Math.min(SPECIAL_MAX, s.specialCharge + 28);
  s.screen = SCREEN_PLAY;
  loadStage(s, s.stageIndex + 1, s.mode);
  s.audio.overdrive?.();
  return true;
}

export function loadStage(s, stageIndex, mode = s.mode) {
  s.stageIndex = stageIndex;
  s.mode = mode;
  const built = buildStageCells(stageIndex, s.rng, mode);
  s.stageInfo = built.stage;
  s.grid = new Map();
  for (const c of built.cells) s.grid.set(cellKey(c.row, c.col), c);
  s.drops = [];
  s.shot = null;
  clearEffects(s.fx);
  s.ceilingY = CHAMBER_Y + 30;
  s.ceilingTargetY = CHAMBER_Y + 30;
  s.pressRows = 0;
  s.pressMax = Math.max(4, built.stage.pressShots + s.mods.pressDelta);
  s.pressCountdown = s.pressMax;
  s.cryoShotsLeft = 0;
  s.equippedSpecial = null;
  s.feel.recoil = 0;
  s.aimAngle = -Math.PI * 0.5;
  s.stageInitialOrbs = Math.max(1, countRemovableOrbs(s.grid));
  s.bossSealsTotal = built.stage.boss ? countBossSeals(s.grid) : 0;
  s.bossSealsLeft = s.bossSealsTotal;
  s.lastBanner = built.stage.boss
    ? `BOSS · ${built.stage.boss.name}`
    : `CHAMBER ${stageIndex} · ${built.stage.name.toUpperCase()}`;
  s.lastBannerTimer = 2.2;
  s.currentColor = pickFairColor(s);
  s.nextColor = pickFairColor(s, s.currentColor);
  refreshAimPreview(s);
}

export function setAimPoint(s, px, py) {
  const dx = px - CANNON_X;
  const dy = Math.min(-24, py - CANNON_Y);
  s.aimAngle = clamp(Math.atan2(dy, dx), MIN_AIM_ANGLE, MAX_AIM_ANGLE);
}

export function steerAim(s, dir, dt, micro = false) {
  if (!dir) return;
  const rate = AIM_KEY_SPEED * s.mods.aimSpeedScale * (micro ? AIM_MICRO_SCALE : 1);
  s.aimAngle = clamp(s.aimAngle + dir * rate * dt, MIN_AIM_ANGLE, MAX_AIM_ANGLE);
}

export function swapOrb(s) {
  if (s.screen !== SCREEN_PLAY || s.shot) return false;
  if (s.equippedSpecial) { s.equippedSpecial = null; s.audio.swap?.(); return true; }
  const tmp = s.currentColor;
  s.currentColor = s.nextColor;
  s.nextColor = tmp;
  s.audio.swap?.();
  return true;
}

export function selectSpecial(s, id) {
  if (s.screen !== SCREEN_PLAY || s.shot) return false;
  const def = SPECIALS[id];
  if (!def) return false;
  const cost = effectiveSpecialCost(def, s.mods);
  if (s.specialCharge < cost) return false;

  if (id === 'cryo') {
    s.specialCharge = Math.max(0, s.specialCharge - cost);
    s.cryoShotsLeft += CRYO_LOCK_SHOTS;
    s.equippedSpecial = null;
    spawnShockwave(s.fx, CANNON_X, s.ceilingY + 24, 340, '#73e2ff', 7);
    spawnPopup(s.fx, CANNON_X, DANGER_Y - 120, `CRYO LOCK +${CRYO_LOCK_SHOTS}`, '#bff2ff', 22, 1.3, true);
    pulseFlash(s.feel, '#68d7ff', 0.22);
    s.audio.cryo?.();
    return true;
  }
  s.equippedSpecial = s.equippedSpecial === id ? null : id;
  s.audio.uiClick?.();
  return true;
}

export function fireShot(s) {
  if (s.screen !== SCREEN_PLAY) return false;
  if (s.shot) {
    s.bufferedFire = 0.16; // Input buffering for snappy arcade cadence
    return false;
  }
  const special = s.equippedSpecial;
  if (special) {
    const cost = effectiveSpecialCost(SPECIALS[special], s.mods);
    if (s.specialCharge < cost) s.equippedSpecial = null;
    else s.specialCharge = Math.max(0, s.specialCharge - cost);
  }
  s.shotsFired++;
  s.feel.recoil = 1;
  s.equippedSpecial = null;
  if (special === 'laser') {
    executeLaserShot(s);
    return true;
  }
  const speed = special === 'bomb' ? SHOT_SPEED * 0.92 : SHOT_SPEED;
  s.shot = {
    x: CANNON_X + Math.cos(s.aimAngle) * 28,
    y: CANNON_Y + Math.sin(s.aimAngle) * 28,
    vx: Math.cos(s.aimAngle) * speed,
    vy: Math.sin(s.aimAngle) * speed,
    color: s.currentColor,
    special,
    bounces: 0,
    squash: 0,
    trail: [{ x: CANNON_X, y: CANNON_Y }],
  };
  s.audio.launch?.(Boolean(special));
  spawnPopBurst(s.fx, s.shot.x, s.shot.y, special ? SPECIALS[special].color : ORB_COLORS[s.currentColor].rim, s.rng, 6, 0.55);
  return true;
}

export function stepWorld(s, dt) {
  s.time += dt;
  for (let i = 0; i < s.bucketFlash.length; i++) s.bucketFlash[i] = Math.max(0, s.bucketFlash[i] - dt * 2.8);
  if (s.lastBannerTimer > 0) s.lastBannerTimer = Math.max(0, s.lastBannerTimer - dt);
  if (s.bufferedFire > 0) s.bufferedFire = Math.max(0, s.bufferedFire - dt);

  stepFeel(s.feel, dt);
  if (s.feel.hitstop > 0) {
    stepEffects(s.fx, dt * 0.25);
    return;
  }
  s.ceilingY += (s.ceilingTargetY - s.ceilingY) * Math.min(1, dt * 8);
  stepOrbRipples(s.grid, dt);
  stepEffects(s.fx, dt);

  if (s.screen !== SCREEN_PLAY) {
    stepFallingDrops(s.drops, dt, s.mods.gildedBuckets, (drop, idx, mult) => {
      s.bucketFlash[idx] = 1;
      spawnPopBurst(s.fx, drop.x, drop.y, drop.tint, s.rng, 6, 0.5);
    });
    return;
  }

  if (s.overdriveTimer > 0) {
    s.overdriveTimer = Math.max(0, s.overdriveTimer - dt);
    const totalDur = OVERDRIVE_DURATION + s.mods.overdriveExtraSec;
    s.overdrive = (s.overdriveTimer / totalDur) * OVERDRIVE_MAX;
    s.specialCharge = Math.min(SPECIAL_MAX, s.specialCharge + dt * 4.5);
  }

  const lowY = lowestOrbY(s.grid, s.ceilingY);
  s.dangerLevel = clamp((lowY - (DANGER_Y - 120)) / 120, 0, 1);
  if (s.dangerLevel > 0.52) {
    s.dangerPulseTimer -= dt;
    if (s.dangerPulseTimer <= 0) {
      s.dangerPulseTimer = 1.15 - s.dangerLevel * 0.55;
      s.audio.danger?.(s.dangerLevel);
    }
  }

  if (s.shot) {
    const res = stepProjectile(s.shot, dt, s.ceilingY, s.grid);
    for (const b of res.bounces) {
      const tint = s.shot.special ? SPECIALS[s.shot.special].color : ORB_COLORS[s.shot.color].rim;
      spawnWallBounceSparks(s.fx, b.x, b.y, b.wall, tint, s.rng);
      s.audio.bounce?.(b.index);
      spawnPopup(s.fx, b.x + (b.wall === 'left' ? 52 : -52), b.y, b.index === 1 ? 'BANK!' : `BANK ×${b.index}`, '#ffe28e', 16, 0.72);
    }
    if (res.collided || res.hitCeiling) {
      resolveShotLanding(s, s.shot, res.collided, res.hitCeiling);
      s.shot = null;
      if (s.bufferedFire > 0 && s.screen === SCREEN_PLAY) {
        s.bufferedFire = 0;
        fireShot(s);
      }
    }
  }

  stepFallingDrops(s.drops, dt, s.mods.gildedBuckets, (drop, idx, mult) => {
    const bonus = Math.round(SCORE.dropBase * mult * s.mods.dropScale * scoreMult(s));
    s.bucketFlash[idx] = 1;
    s.orbsDropped++;
    const safeX = Math.abs(drop.x - CANNON_X) < 56 ? (drop.x < CANNON_X ? CANNON_X - 96 : CANNON_X + 96) : drop.x;
    addScore(s, bonus, safeX, drop.y - 36, `×${mult} +${bonus}`, mult >= 3 ? '#ffe07d' : '#a8e8ff', mult >= 5 ? 18 : 15);
    spawnPopBurst(s.fx, drop.x, drop.y, drop.tint, s.rng, 7, 0.65);
    addCharge(s, CHARGE.perDrop, CHARGE.overdrivePerDrop * (mult >= 3 ? 1.4 : 1));
    s.audio.bucket?.(mult);
  });

  refreshAimPreview(s);
}

export function refreshAimPreview(s) {
  const maxBounces = (s.overdriveTimer > 0 || s.cryoShotsLeft > 0 ? 3 : 2) + s.mods.extraBounces;
  if (s.equippedSpecial === 'laser') {
    s.aimCache = {
      mode: 'laser',
      laser: traceLaserPath(s.aimAngle, s.ceilingY, s.grid, SPECIALS.laser.maxHits + s.mods.laserExtraHits),
    };
  } else {
    s.aimCache = {
      mode: 'ball',
      path: traceAimPath(s.aimAngle, s.ceilingY, s.grid, maxBounces, s.currentColor, s.equippedSpecial),
    };
  }
}

export function getGrade(s) {
  const acc = s.shotsFired > 0 ? s.scoringShots / s.shotsFired : 0;
  if (s.score >= 38000 || (s.screen === SCREEN_VICTORY && acc >= 0.7)) return 'S+';
  if (s.score >= 22000 || s.screen === SCREEN_VICTORY) return 'S';
  if (s.score >= 12000 || s.stageIndex >= 4) return 'A';
  if (s.score >= 5500 || s.stageIndex >= 2) return 'B';
  return 'C';
}

function executeLaserShot(s) {
  const maxHits = SPECIALS.laser.maxHits + s.mods.laserExtraHits;
  const laser = traceLaserPath(s.aimAngle, s.ceilingY, s.grid, maxHits);
  spawnLaserBeam(s.fx, laser.points, '#64f6ff');
  triggerShake(s.feel, 8, 0.24);
  pulseFlash(s.feel, '#6bf3ff', 0.26);
  s.audio.laser?.();
  if (laser.bouncePoints.length > 0) {
    const b = laser.bouncePoints[0];
    spawnWallBounceSparks(s.fx, b.x, b.y, b.wall, '#6bf3ff', s.rng);
    s.bankShots++;
  }
  const removed = [];
  for (const h of laser.hitCells) {
    if (s.grid.has(cellKey(h.cell.row, h.cell.col))) removed.push(h.cell);
  }
  if (removed.length > 0) {
    s.scoringShots++;
    s.combo++;
    s.maxCombo = Math.max(s.maxCombo, s.combo);
    const pts = removeCells(s, removed, laser.bouncePoints.length, { isBomb: false, bonusScale: 1 });
    const mid = laser.hitCells[Math.floor(laser.hitCells.length / 2)];
    spawnPopup(s.fx, mid.x, mid.y - 26, `PIERCE ×${removed.length} +${pts}`, '#9ef8ff', 20, 1.25, true);
    finishTurn(s, true, true);
  } else {
    spawnPopup(s.fx, CANNON_X, CANNON_Y - 120, 'LASER MISSED', '#ff9d9d', 18, 0.95);
    finishTurn(s, false, false);
  }
}

function resolveShotLanding(s, shot, collided, hitCeiling) {
  const snap = worldToNearestEmptyCell(shot.x, shot.y, s.ceilingY, s.grid, hitCeiling ? 0 : -1);
  if (!snap) { triggerGameOver(s); return; }

  applyImpactRipple(s.grid, s.ceilingY, snap.x, snap.y, shot.special ? 11 : 7.5);
  const bankCount = shot.bounces;
  if (bankCount > 0) s.bankShots++;

  if (shot.special === 'bomb') {
    const targets = collectBombTargets(s.grid, snap.x, snap.y, s.ceilingY);
    spawnShockwave(s.fx, snap.x, snap.y, SPECIALS.bomb.blastRadius * 1.15, '#ff8d3b', 12);
    spawnPopBurst(s.fx, snap.x, snap.y, '#ffb357', s.rng, 22, 1.35);
    triggerShake(s.feel, 11, 0.28);
    pulseFlash(s.feel, '#ff9f43', 0.3);
    triggerHitstop(s.feel, 0.042);
    s.audio.bomb?.();
    const pts = removeCells(s, targets, bankCount, { isBomb: true, bonusScale: 1 });
    if (s.mods.bombOverdriveBonus > 0) addCharge(s, 0, s.mods.bombOverdriveBonus);
    spawnPopup(s.fx, snap.x, snap.y - 26, `SOLAR BLAST +${pts}`, '#ffcf80', 22, 1.25, true);
    if (targets.length > 0) s.scoringShots++;
    finishTurn(s, targets.length > 0, false);
    return;
  }

  if (shot.special === 'prism') {
    const { targets, colorCount } = collectPrismTargets(s.grid, snap.row, snap.col);
    spawnShockwave(s.fx, snap.x, snap.y, 145, '#fff2b0', 9);
    s.audio.prism?.();
    if (targets.length > 0) {
      s.scoringShots++;
      s.combo++;
      s.maxCombo = Math.max(s.maxCombo, s.combo);
      const pts = removeCells(s, targets, bankCount, { isBomb: false, bonusScale: s.mods.prismBonusScale });
      spawnPopup(s.fx, snap.x, snap.y - 26, `PRISM ×${colorCount} +${pts}`, '#fff4be', 22, 1.25, true);
      pulseFlash(s.feel, '#fff4be', 0.22);
      finishTurn(s, true, true);
    } else {
      const placed = makeCell(snap.row, snap.col, s.currentColor, CELL_NORMAL, 1);
      placed.spawnScale = 0.65;
      s.grid.set(cellKey(snap.row, snap.col), placed);
      spawnPopup(s.fx, snap.x, snap.y - 16, 'NO COLOR LINK', '#ffc0b8', 17, 0.9);
      finishTurn(s, false, false);
    }
    return;
  }

  const placed = makeCell(snap.row, snap.col, shot.color, CELL_NORMAL, 1);
  placed.spawnScale = 0.72;
  s.grid.set(cellKey(snap.row, snap.col), placed);
  s.audio.stick?.(1);

  const directHits = collided ? [collided] : [];
  if (collided && collided.type === CELL_PRISM) {
    const converted = convertPrismNeighbors(s.grid, collided, shot.color);
    if (converted.length > 0) {
      const pPos = cellToWorld(collided.row, collided.col, s.ceilingY);
      spawnShockwave(s.fx, pPos.x, pPos.y, 110, '#f5d9ff', 6);
      spawnPopup(s.fx, pPos.x, pPos.y - 20, `CONVERT +${converted.length}`, '#f0ceff', 18, 1.0);
      s.audio.prism?.();
    }
  }

  const cluster = findColorCluster(s.grid, snap.row, snap.col, shot.color);
  if (cluster.length >= 3) {
    s.scoringShots++;
    s.combo++;
    s.maxCombo = Math.max(s.maxCombo, s.combo);
    if (bankCount > 0) addCharge(s, CHARGE.perBank * bankCount, CHARGE.overdrivePerBank * bankCount);
    const pts = removeCells(s, cluster, bankCount, { isBomb: false, bonusScale: 1 });
    const label = s.combo >= 2 ? `CASCADE ×${s.combo} +${pts}` : bankCount > 0 ? `BANK +${pts}` : `+${pts}`;
    spawnPopup(s.fx, snap.x, snap.y - 22, label, s.combo >= 3 ? '#ffdf78' : '#fff6d6', s.combo >= 3 ? 21 : 18, 1.15, s.combo >= 3);
    s.audio.pop?.(cluster.length, s.combo);
    if (cluster.length >= 5) { triggerHitstop(s.feel, 0.032); triggerShake(s.feel, 6, 0.18); }
    else if (bankCount > 0) triggerShake(s.feel, 4, 0.12);
    finishTurn(s, true, true);
  } else {
    const { cracked, heated, bossHits } = damageAdjacentHazards(s.grid, [], directHits, bankCount > 0 && s.mods.moltenBank);
    handleHazardFeedback(s, cracked, heated, bossHits);
    s.combo = 0;
    finishTurn(s, false, false);
  }
}

function handleHazardFeedback(s, cracked, heated, bossHits) {
  for (const ev of cracked) {
    const p = cellToWorld(ev.cell.row, ev.cell.col, s.ceilingY);
    spawnPopBurst(s.fx, p.x, p.y, '#9be8ff', s.rng, ev.broken ? 11 : 6, 0.75);
    s.audio.frost?.(ev.broken);
  }
  for (const bh of bossHits) {
    const p = cellToWorld(bh.cell.row, bh.cell.col, s.ceilingY);
    spawnShockwave(s.fx, p.x, p.y, 120, '#ffd978', 8);
    if (bh.broken) {
      s.grid.delete(cellKey(bh.cell.row, bh.cell.col));
      s.bossSealsLeft = countBossSeals(s.grid);
      s.score += SCORE.bossSealBonus * scoreMult(s);
      updateBestScore(s);
      addCharge(s, CHARGE.perBossSeal, 22);
      spawnPopup(s.fx, p.x, p.y - 24, 'SEAL SHATTERED! +1200', '#ffe88a', 20, 1.35, true);
      triggerShake(s.feel, 10, 0.28);
      s.audio.bomb?.();
    } else {
      spawnPopup(s.fx, p.x, p.y - 20, 'SEAL CRACKED!', '#ffd8a0', 17, 0.95);
      s.audio.frost?.(false);
    }
  }
  for (const v of heated) {
    const p = cellToWorld(v.row, v.col, s.ceilingY);
    if (v.heat >= s.mods.volatileHeatLimit) {
      const blast = collectVolatileBlast(s.grid, v);
      removeCells(s, blast, 0, { isBomb: true, bonusScale: 1 });
      s.pressCountdown = Math.max(1, s.pressCountdown - 1);
      spawnPopup(s.fx, p.x, p.y - 26, 'OVERHEAT! -1 PRESS', '#ff8b78', 18, 1.15, true);
      triggerShake(s.feel, 9, 0.24);
      s.audio.volatile?.(true);
    } else {
      spawnPopup(s.fx, p.x, p.y - 18, 'VOLATILE! HOT', '#ffab5e', 16, 0.9);
      s.audio.volatile?.(false);
    }
  }
}

function removeCells(s, initialCells, bankCount, meta) {
  const queue = [...initialCells];
  const removedMap = new Map();
  let crownCount = 0;
  let volatileCount = 0;
  let sealCount = 0;

  while (queue.length > 0) {
    const cell = queue.shift();
    const k = cellKey(cell.row, cell.col);
    if (removedMap.has(k) || !s.grid.has(k)) continue;
    removedMap.set(k, cell);
    s.grid.delete(k);

    const pos = cellToWorld(cell.row, cell.col, s.ceilingY);
    const tint = cell.type === CELL_STONE ? '#9aa3b2'
      : cell.type === CELL_CROWN ? '#ffd966'
      : cell.type === CELL_BOSS ? '#ffae42'
      : cell.type === CELL_VOLATILE ? '#ff7a33'
      : ORB_COLORS[Math.max(0, cell.color)].main;
    spawnPopBurst(s.fx, pos.x, pos.y, tint, s.rng, cell.type === CELL_BOSS || cell.type === CELL_CROWN ? 18 : 9, cell.type === CELL_BOSS ? 1.4 : 0.95);

    if (cell.type === CELL_CROWN) {
      crownCount++; s.crownsClaimed++;
      addCharge(s, CHARGE.perCrown, 24);
      spawnPopup(s.fx, pos.x, pos.y - 26, `CROWN +${SCORE.crownBonus * scoreMult(s)}`, '#ffe57a', 19, 1.15);
    } else if (cell.type === CELL_BOSS) {
      sealCount++;
      addCharge(s, CHARGE.perBossSeal, 22);
      spawnShockwave(s.fx, pos.x, pos.y, 145, '#ffdf75', 10);
      spawnPopup(s.fx, pos.x, pos.y - 26, 'BOSS SEAL SHATTERED!', '#ffe896', 21, 1.35, true);
    } else if (cell.type === CELL_VOLATILE) {
      volatileCount++;
      addCharge(s, CHARGE.perVolatile, 12);
      spawnShockwave(s.fx, pos.x, pos.y, 132, '#ff8636', 9);
      s.audio.volatile?.(true);
      for (const c of collectVolatileBlast(s.grid, cell)) queue.push(c);
    }
  }

  const removed = [...removedMap.values()];
  s.orbsPopped += removed.length;

  const { cracked, heated, bossHits } = damageAdjacentHazards(s.grid, removed, [], false);
  handleHazardFeedback(s, cracked, heated, bossHits);
  if (s.stageInfo?.boss) s.bossSealsLeft = countBossSeals(s.grid);

  const floating = findFloatingCells(s.grid);
  if (floating.length > 0) {
    for (const f of floating) {
      const pos = cellToWorld(f.row, f.col, s.ceilingY);
      s.grid.delete(cellKey(f.row, f.col));
      const tint = f.type === CELL_STONE ? '#9aa3b2'
        : f.type === CELL_CROWN || f.type === CELL_BOSS ? '#ffd966'
        : ORB_COLORS[Math.max(0, f.color)].main;
      s.drops.push({ x: pos.x, y: pos.y, vx: s.rng.range(-125, 125), vy: s.rng.range(-190, -50), color: f.color, type: f.type, tint, rot: 0, vrot: s.rng.range(-4, 4) });
    }
    s.audio.avalanche?.(floating.length);
    if (floating.length >= 4) {
      spawnPopup(s.fx, CANNON_X, DANGER_Y - 125, `AVALANCHE ×${floating.length}!`, '#ffd97a', 22, 1.35, true);
      triggerShake(s.feel, 7, 0.22);
    }
  }

  const comboMult = meta.isBomb ? 1 : 1 + Math.max(0, s.combo - 1) * 0.35;
  const bankMult = 1 + bankCount * SCORE.bankBonusPerBounce * s.mods.bankBonusScale;
  const rawPts =
    removed.length * SCORE.popBase * comboMult * bankMult +
    crownCount * SCORE.crownBonus +
    volatileCount * SCORE.volatileBonus +
    sealCount * SCORE.bossSealBonus;
  const totalPts = Math.round(rawPts * (meta.bonusScale ?? 1) * scoreMult(s));
  s.score += totalPts;
  updateBestScore(s);
  addCharge(s, meta.isBomb ? removed.length * 2.2 : removed.length * CHARGE.perPop, meta.isBomb ? removed.length * 1.4 : removed.length * CHARGE.overdrivePerPop);
  return totalPts;
}

function finishTurn(s, hadPop, isComboHit) {
  const bossDefeated = Boolean(s.stageInfo?.boss && countBossSeals(s.grid) === 0);
  if (bossDefeated || countRemovableOrbs(s.grid) === 0) {
    for (const cell of [...s.grid.values()]) {
      const p = cellToWorld(cell.row, cell.col, s.ceilingY);
      s.grid.delete(cellKey(cell.row, cell.col));
      s.drops.push({ x: p.x, y: p.y, vx: s.rng.range(-95, 95), vy: -140, color: cell.color, type: cell.type, tint: '#ffd978', rot: 0, vrot: 3 });
    }
    triggerStageClear(s, bossDefeated);
    return;
  }

  s.currentColor = s.nextColor;
  const avail = remainingColors(s.grid);
  if (avail.length > 0 && !avail.includes(s.currentColor)) s.currentColor = s.rng.pick(avail);
  s.nextColor = pickFairColor(s, s.currentColor);

  if (s.cryoShotsLeft > 0) {
    s.cryoShotsLeft = Math.max(0, s.cryoShotsLeft - 1);
  } else if (!hadPop) {
    s.pressCountdown -= 1;
    if (s.pressCountdown <= 0) {
      s.pressRows += 1;
      s.ceilingTargetY += CELL_DY;
      s.pressCountdown = Math.max(4, s.pressMax - Math.floor(s.pressRows / 3));
      triggerShake(s.feel, 8, 0.24);
      spawnPopup(s.fx, CANNON_X, s.ceilingTargetY + 42, 'PRESS ADVANCE!', '#ff9d80', 20, 1.1, true);
      s.audio.press?.();
    }
  } else if (isComboHit && s.combo >= 2 && s.pressCountdown < s.pressMax) {
    s.pressCountdown += 1;
  }

  if (lowestOrbY(s.grid, s.ceilingTargetY) >= DANGER_Y) triggerGameOver(s);
}

function triggerStageClear(s, bossDefeated) {
  const clearBonus = Math.round(
    (SCORE.stageClearBase + s.stageIndex * 380 + s.pressCountdown * SCORE.unusedPressShotBonus + (bossDefeated ? SCORE.bossClearBonus : 0)) * scoreMult(s)
  );
  s.stageBonus = clearBonus;
  s.score += clearBonus;
  updateBestScore(s);
  spawnConfetti(s.fx, s.rng, 64);
  pulseFlash(s.feel, '#ffe594', 0.3);
  s.audio.stageClear?.();

  if (s.mode === 'campaign' && s.stageIndex >= TOTAL_CAMPAIGN_STAGES) {
    s.screen = SCREEN_VICTORY;
  } else {
    s.draftOptions = rollRelicDraft(s.rng, s.relics);
    s.screen = SCREEN_DRAFT;
  }
}

function triggerGameOver(s) {
  s.screen = SCREEN_OVER;
  s.shot = null;
  s.equippedSpecial = null;
  updateBestScore(s);
  triggerShake(s.feel, 12, 0.36);
  pulseFlash(s.feel, '#ff5964', 0.32);
  s.audio.gameOver?.();
}

function addScore(s, pts, x, y, text, color, size) {
  s.score += pts;
  updateBestScore(s);
  spawnPopup(s.fx, x, y, text, color, size, 1.0);
}

function addCharge(s, specialPts, overdrivePts) {
  s.specialCharge = Math.min(SPECIAL_MAX, s.specialCharge + specialPts * s.mods.chargeScale);
  if (s.overdriveTimer <= 0) {
    s.overdrive = Math.min(OVERDRIVE_MAX, s.overdrive + overdrivePts);
    if (s.overdrive >= OVERDRIVE_MAX) {
      s.overdriveTimer = OVERDRIVE_DURATION + s.mods.overdriveExtraSec;
      pulseFlash(s.feel, '#ffe17d', 0.32);
      spawnPopup(s.fx, CANNON_X, DANGER_Y - 58, 'HELIOS 9000 OVERDRIVE ×2', '#fff0a3', 20, 1.45, true);
      s.audio.overdrive?.();
    }
  }
}

function scoreMult(s) {
  return s.overdriveTimer > 0 ? SCORE.overdriveMultiplier : 1;
}

function pickFairColor(s, avoid = -1) {
  const avail = remainingColors(s.grid);
  if (avail.length === 0) return 0;
  if (avail.length === 1) return avail[0];
  const pool = avoid >= 0 && avail.length > 2 && s.rng.next() < 0.45 ? avail.filter((c) => c !== avoid) : avail;
  return s.rng.pick(pool);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function loadBestScore() {
  try {
    const num = Number(window.localStorage?.getItem(STORAGE_KEY_BEST));
    return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
  } catch {
    return 0;
  }
}

function updateBestScore(s) {
  if (s.score > s.bestScore) {
    s.bestScore = s.score;
    try { window.localStorage?.setItem(STORAGE_KEY_BEST, String(s.bestScore)); } catch {}
  }
}
