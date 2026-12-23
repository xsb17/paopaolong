// Complete simulation state machine for HELIOS 9000.
// Manages modes, stages, aiming, firing, wall rebounds, match/drop combos, special orbs,
// ceiling pressure, Overdrive 9000, win/lose states, and event emission to audio & visuals.

import {
  AIM_KEY_SPEED,
  AIM_MICRO_SCALE,
  CANNON_X,
  CANNON_Y,
  CELL_CROWN,
  CELL_DY,
  CELL_FROST,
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
  countRemovableOrbs,
  findColorCluster,
  findFloatingCells,
  lowestOrbY,
  remainingColors,
  worldToNearestEmptyCell,
} from './grid.js';
import { buildStageCells, makeCell, TOTAL_CAMPAIGN_STAGES } from './levels.js';
import {
  addScreenFlash,
  addShake,
  clearEffects,
  createEffects,
  spawnConfetti,
  spawnLaserBeam,
  spawnPopBurst,
  spawnPopup,
  spawnShockwave,
  spawnWallBounceSparks,
  stepEffects,
} from './particles.js';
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

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_STAGE_CLEAR = 'stage_clear';
export const SCREEN_VICTORY = 'victory';
export const SCREEN_OVER = 'over';

export function createWorld(seed = 1, audioHooks = {}) {
  const rng = createRng(seed);
  const fx = createEffects();
  const s = {
    seed,
    rng,
    audio: audioHooks,
    screen: SCREEN_TITLE,
    mode: 'campaign',
    stageIndex: 1,
    stageInfo: null,
    grid: new Map(),
    drops: [],
    shot: null,
    fx,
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
    specialCharge: 45,
    overdrive: 0,
    overdriveTimer: 0,
    recoil: 0,
    time: 0,
    dangerLevel: 0,
    dangerPulseTimer: 0,
    stageBonus: 0,
    bucketFlash: [0, 0, 0, 0, 0, 0, 0],
    aimCache: null,
    stageInitialOrbs: 1,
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
  s.score = 0;
  s.combo = 0;
  s.maxCombo = 0;
  s.shotsFired = 0;
  s.scoringShots = 0;
  s.bankShots = 0;
  s.orbsPopped = 0;
  s.orbsDropped = 0;
  s.crownsClaimed = 0;
  s.specialCharge = 45;
  s.overdrive = 0;
  s.overdriveTimer = 0;
  s.equippedSpecial = null;
  s.screen = SCREEN_PLAY;
  loadStage(s, 1, mode);
  s.audio.uiClick?.();
}

export function advanceStage(s) {
  const next = s.stageIndex + 1;
  s.screen = SCREEN_PLAY;
  s.specialCharge = Math.min(SPECIAL_MAX, s.specialCharge + 25);
  loadStage(s, next, s.mode);
  s.audio.uiClick?.();
}

export function loadStage(s, stageIndex, mode = s.mode) {
  s.stageIndex = stageIndex;
  s.mode = mode;
  const built = buildStageCells(stageIndex, s.rng, mode);
  s.stageInfo = built.stage;
  s.grid = new Map();
  for (let i = 0; i < built.cells.length; i++) {
    const c = built.cells[i];
    s.grid.set(cellKey(c.row, c.col), c);
  }
  s.drops = [];
  s.shot = null;
  clearEffects(s.fx);
  s.ceilingY = CHAMBER_Y + 30;
  s.ceilingTargetY = CHAMBER_Y + 30;
  s.pressRows = 0;
  s.pressMax = built.stage.pressShots;
  s.pressCountdown = built.stage.pressShots;
  s.cryoShotsLeft = 0;
  s.equippedSpecial = null;
  s.recoil = 0;
  s.aimAngle = -Math.PI * 0.5;
  s.lastBanner = `STAGE ${stageIndex} · ${built.stage.name.toUpperCase()}`;
  s.lastBannerTimer = 2.2;
  s.stageInitialOrbs = Math.max(1, countRemovableOrbs(s.grid));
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
  const rate = AIM_KEY_SPEED * (micro ? AIM_MICRO_SCALE : 1);
  s.aimAngle = clamp(s.aimAngle + dir * rate * dt, MIN_AIM_ANGLE, MAX_AIM_ANGLE);
}

export function swapOrb(s) {
  if (s.screen !== SCREEN_PLAY || s.shot) return false;
  if (s.equippedSpecial) {
    s.equippedSpecial = null;
    s.audio.swap?.();
    return true;
  }
  const tmp = s.currentColor;
  s.currentColor = s.nextColor;
  s.nextColor = tmp;
  s.audio.swap?.();
  return true;
}

/** Equip or cancel a tactical Special Orb; Cryo Lock activates instantaneously. */
export function selectSpecial(s, id) {
  if (s.screen !== SCREEN_PLAY || s.shot) return false;
  const def = SPECIALS[id];
  if (!def || s.specialCharge < def.cost) return false;

  if (id === 'cryo') {
    s.specialCharge = Math.max(0, s.specialCharge - def.cost);
    s.cryoShotsLeft += CRYO_LOCK_SHOTS;
    s.equippedSpecial = null;
    spawnShockwave(s.fx, CANNON_X, s.ceilingY + 24, 340, '#73e2ff', 7);
    spawnPopup(s.fx, CANNON_X, DANGER_Y - 120, `CRYO LOCK +${CRYO_LOCK_SHOTS}`, '#bff2ff', 24, 1.35);
    addScreenFlash(s.fx, '#68d7ff', 0.22);
    s.audio.cryo?.();
    return true;
  }

  if (s.equippedSpecial === id) {
    s.equippedSpecial = null;
    s.audio.uiClick?.();
    return true;
  }

  s.equippedSpecial = id;
  s.audio.uiClick?.();
  return true;
}

/** Fire the currently loaded orb or equipped tactical special. */
export function fireShot(s) {
  if (s.screen !== SCREEN_PLAY || s.shot) return false;

  const special = s.equippedSpecial;
  if (special) {
    const cost = SPECIALS[special].cost;
    if (s.specialCharge < cost) {
      s.equippedSpecial = null;
    } else {
      s.specialCharge = Math.max(0, s.specialCharge - cost);
    }
  }

  s.shotsFired++;
  s.recoil = 1;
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
    squashAxis: 'x',
    trail: [{ x: CANNON_X, y: CANNON_Y }],
  };
  s.audio.launch?.(Boolean(special));
  spawnPopBurst(
    s.fx,
    s.shot.x,
    s.shot.y,
    special ? SPECIALS[special].color : ORB_COLORS[s.currentColor].rim,
    s.rng,
    6,
    0.55
  );
  return true;
}

export function stepWorld(s, dt) {
  s.time += dt;
  for (let i = 0; i < s.bucketFlash.length; i++) {
    s.bucketFlash[i] = Math.max(0, s.bucketFlash[i] - dt * 2.8);
  }
  if (s.lastBannerTimer > 0) s.lastBannerTimer = Math.max(0, s.lastBannerTimer - dt);
  if (s.recoil > 0) s.recoil = Math.max(0, s.recoil - dt * 5.8);

  if (s.fx.hitstop > 0) {
    s.fx.hitstop = Math.max(0, s.fx.hitstop - dt);
    stepEffects(s.fx, dt * 0.2);
    return;
  }

  // Smooth ceiling press interpolation.
  s.ceilingY += (s.ceilingTargetY - s.ceilingY) * Math.min(1, dt * 8);
  stepOrbRipples(s.grid, dt);
  stepEffects(s.fx, dt);

  if (s.screen !== SCREEN_PLAY) {
    // Keep falling drops alive during clear/end celebration frames.
    stepFallingDrops(s.drops, dt, (drop, idx, mult) => {
      s.bucketFlash[idx] = 1;
      spawnPopBurst(s.fx, drop.x, drop.y, drop.tint, s.rng, 6, 0.55);
      addScore(s, Math.round(SCORE.dropBase * mult), drop.x, drop.y - 16, `+${Math.round(SCORE.dropBase * mult)}`, '#ffdf86', 17);
    });
    return;
  }

  if (s.overdriveTimer > 0) {
    s.overdriveTimer = Math.max(0, s.overdriveTimer - dt);
    s.overdrive = (s.overdriveTimer / OVERDRIVE_DURATION) * OVERDRIVE_MAX;
    s.specialCharge = Math.min(SPECIAL_MAX, s.specialCharge + dt * 4.5);
  }

  // Danger proximity telemetry.
  const lowY = lowestOrbY(s.grid, s.ceilingY);
  s.dangerLevel = clamp((lowY - (DANGER_Y - 120)) / 120, 0, 1);
  if (s.dangerLevel > 0.52) {
    s.dangerPulseTimer -= dt;
    if (s.dangerPulseTimer <= 0) {
      s.dangerPulseTimer = 1.15 - s.dangerLevel * 0.55;
      s.audio.danger?.(s.dangerLevel);
    }
  }

  // Active projectile physics.
  if (s.shot) {
    const res = stepProjectile(s.shot, dt, s.ceilingY, s.grid);
    for (let i = 0; i < res.bounces.length; i++) {
      const b = res.bounces[i];
      const tint = s.shot.special ? SPECIALS[s.shot.special].color : ORB_COLORS[s.shot.color].rim;
      spawnWallBounceSparks(s.fx, b.x, b.y, b.wall, tint, s.rng);
      s.audio.bounce?.(b.index);
      if (b.index === 1) {
        spawnPopup(s.fx, b.x + (b.wall === 'left' ? 48 : -48), b.y, 'BANK!', '#ffe28e', 16, 0.72);
      } else {
        spawnPopup(s.fx, b.x + (b.wall === 'left' ? 56 : -56), b.y, `BANK ×${b.index}`, '#ffbe55', 19, 0.8);
      }
    }
    if (res.collided || res.hitCeiling) {
      resolveShotLanding(s, s.shot, res.collided, res.hitCeiling);
      s.shot = null;
    }
  }

  // Falling avalanche orbs -> catch buckets.
  stepFallingDrops(s.drops, dt, (drop, idx, mult) => {
    const bonus = Math.round(SCORE.dropBase * mult * scoreMult(s));
    s.bucketFlash[idx] = 1;
    s.orbsDropped++;
    addScore(s, bonus, drop.x, drop.y - 46, `×${mult} +${bonus}`, mult >= 3 ? '#ffe07d' : '#a8e8ff', mult >= 5 ? 19 : 15);
    spawnPopBurst(s.fx, drop.x, drop.y, drop.tint, s.rng, 7, 0.65);
    addCharge(s, CHARGE.perDrop, CHARGE.overdrivePerDrop * (mult >= 3 ? 1.4 : 1));
    s.audio.bucket?.(mult);
  });

  refreshAimPreview(s);
}

export function refreshAimPreview(s) {
  const maxBounces = s.overdriveTimer > 0 || s.cryoShotsLeft > 0 ? 3 : 2;
  if (s.equippedSpecial === 'laser') {
    s.aimCache = {
      mode: 'laser',
      laser: traceLaserPath(s.aimAngle, s.ceilingY, s.grid, SPECIALS.laser.maxHits),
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
  if (s.score >= 28000 || (s.stageIndex >= TOTAL_CAMPAIGN_STAGES && s.screen === SCREEN_VICTORY && acc >= 0.72)) return 'S+';
  if (s.score >= 16000 || (s.screen === SCREEN_VICTORY)) return 'S';
  if (s.score >= 9000 || s.stageIndex >= 3) return 'A';
  if (s.score >= 4200 || s.stageIndex >= 2) return 'B';
  return 'C';
}

function executeLaserShot(s) {
  const laser = traceLaserPath(s.aimAngle, s.ceilingY, s.grid, SPECIALS.laser.maxHits);
  spawnLaserBeam(s.fx, laser.points, '#5ef4ff');
  addShake(s.fx, 8, 0.24);
  addScreenFlash(s.fx, '#6bf3ff', 0.28);
  s.audio.laser?.();

  if (laser.bouncePoints.length > 0) {
    const b = laser.bouncePoints[0];
    spawnWallBounceSparks(s.fx, b.x, b.y, b.wall, '#6bf3ff', s.rng);
    s.bankShots++;
  }

  const removed = [];
  for (let i = 0; i < laser.hitCells.length; i++) {
    const { cell } = laser.hitCells[i];
    const k = cellKey(cell.row, cell.col);
    if (s.grid.has(k)) {
      removed.push(cell);
    }
  }

  if (removed.length > 0) {
    s.scoringShots++;
    s.combo++;
    s.maxCombo = Math.max(s.maxCombo, s.combo);
    const pts = removeCells(s, removed, laser.bouncePoints.length, { reason: 'LASER PIERCE!', isBomb: false });
    const mid = laser.hitCells[Math.floor(laser.hitCells.length / 2)];
    spawnPopup(s.fx, mid.x, mid.y - 22, `PIERCE ×${removed.length} +${pts}`, '#9ef8ff', 20, 1.15, true);
    finishTurn(s, true, true);
  } else {
    spawnPopup(s.fx, CANNON_X, CANNON_Y - 120, 'LASER MISSED', '#ff9d9d', 18, 0.95);
    finishTurn(s, false, false);
  }
}

function resolveShotLanding(s, shot, collided, hitCeiling) {
  const snap = worldToNearestEmptyCell(shot.x, shot.y, s.ceilingY, s.grid, hitCeiling ? 0 : -1);
  if (!snap) {
    triggerGameOver(s);
    return;
  }

  applyImpactRipple(s.grid, s.ceilingY, snap.x, snap.y, shot.special ? 11 : 7.5);
  const bankCount = shot.bounces;
  if (bankCount > 0) s.bankShots++;

  // Solar Bomb detonates directly on contact without keeping itself on the board.
  if (shot.special === 'bomb') {
    const targets = collectBombTargets(s.grid, snap.x, snap.y, s.ceilingY);
    spawnShockwave(s.fx, snap.x, snap.y, SPECIALS.bomb.blastRadius * 1.15, '#ff8d3b', 12);
    spawnPopBurst(s.fx, snap.x, snap.y, '#ffb357', s.rng, 22, 1.35);
    addShake(s.fx, 11, 0.28);
    addScreenFlash(s.fx, '#ff9f43', 0.32);
    s.fx.hitstop = 0.04;
    s.audio.bomb?.();
    const pts = removeCells(s, targets, bankCount, { reason: 'SOLAR BLAST', isBomb: true });
    spawnPopup(s.fx, snap.x, snap.y - 24, `BLAST +${pts}`, '#ffcf80', 25, 1.2);
    if (targets.length > 0) s.scoringShots++;
    finishTurn(s, targets.length > 0, false);
    return;
  }

  // Prism Wildcard pops all touching color clusters.
  if (shot.special === 'prism') {
    const { targets, colorCount } = collectPrismTargets(s.grid, snap.row, snap.col);
    spawnShockwave(s.fx, snap.x, snap.y, 140, '#fff2b0', 9);
    s.audio.prism?.();
    if (targets.length > 0) {
      s.scoringShots++;
      s.combo++;
      s.maxCombo = Math.max(s.maxCombo, s.combo);
      const pts = removeCells(s, targets, bankCount, { reason: `PRISM ×${colorCount}`, isBomb: false });
      spawnPopup(s.fx, snap.x, snap.y - 24, `PRISM ×${colorCount} +${pts}`, '#fff4be', 24, 1.25);
      addScreenFlash(s.fx, '#fff4be', 0.22);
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

  // Standard glass orb placement & stick ripple.
  const placed = makeCell(snap.row, snap.col, shot.color, CELL_NORMAL, 1);
  placed.spawnScale = 0.72;
  s.grid.set(cellKey(snap.row, snap.col), placed);
  s.audio.stick?.(1);

  // Direct hit reactions (Prism conversion / Volatile overheat / Frost crack).
  let directHits = [];
  if (collided) {
    directHits = [collided];
    if (collided.type === CELL_PRISM) {
      const converted = convertPrismNeighbors(s.grid, collided, shot.color);
      if (converted.length > 0) {
        const pPos = cellToWorld(collided.row, collided.col, s.ceilingY);
        spawnShockwave(s.fx, pPos.x, pPos.y, 110, '#f5d9ff', 6);
        spawnPopup(s.fx, pPos.x, pPos.y - 20, `CONVERT +${converted.length}`, '#f0ceff', 18, 1.0);
        s.audio.prism?.();
      }
    }
  }

  const cluster = findColorCluster(s.grid, snap.row, snap.col, shot.color);
  if (cluster.length >= 3) {
    s.scoringShots++;
    s.combo++;
    s.maxCombo = Math.max(s.maxCombo, s.combo);
    if (bankCount > 0) addCharge(s, CHARGE.perBank * bankCount, CHARGE.overdrivePerBank * bankCount);
    const pts = removeCells(s, cluster, bankCount, { reason: '', isBomb: false });
    const label = s.combo >= 2
      ? `+${pts} · ×${s.combo}`
      : bankCount > 0
        ? `BANK +${pts}`
        : `+${pts}`;
    const tint = s.combo >= 3 ? '#ffdf78' : bankCount > 0 ? '#ffd07d' : ORB_COLORS[shot.color].light;
    spawnPopup(s.fx, snap.x, snap.y - 20, label, tint, s.combo >= 3 ? 25 : 20, 1.1);
    s.audio.pop?.(cluster.length, s.combo);
    if (cluster.length >= 5) {
      s.fx.hitstop = 0.032;
      addShake(s.fx, 6, 0.18);
    } else if (bankCount > 0) {
      addShake(s.fx, 4, 0.12);
    }
    finishTurn(s, true, true);
  } else {
    // Direct Frost crack / Volatile heat risk when shot does NOT match!
    const { cracked, heated } = damageAdjacentHazards(s.grid, [], directHits);
    for (const ev of cracked) {
      const p = cellToWorld(ev.cell.row, ev.cell.col, s.ceilingY);
      spawnPopBurst(s.fx, p.x, p.y, '#9be8ff', s.rng, ev.broken ? 11 : 6, 0.75);
      spawnPopup(s.fx, p.x, p.y - 16, ev.broken ? 'FROST SHATTER' : 'CRACKED', '#b8f0ff', 16, 0.85);
      s.audio.frost?.(ev.broken);
    }
    for (const v of heated) {
      const p = cellToWorld(v.row, v.col, s.ceilingY);
      if (v.heat >= 2) {
        const blast = collectVolatileBlast(s.grid, v);
        removeCells(s, blast, 0, { reason: 'OVERHEAT!', isBomb: true });
        s.pressCountdown = Math.max(1, s.pressCountdown - 1);
        spawnPopup(s.fx, p.x, p.y - 26, 'OVERHEAT! -1 PRESS', '#ff8b78', 19, 1.2);
        addShake(s.fx, 9, 0.25);
        s.audio.volatile?.(true);
      } else {
        spawnPopup(s.fx, p.x, p.y - 18, 'VOLATILE! HOT', '#ffab5e', 16, 0.9);
        s.audio.volatile?.(false);
      }
    }
    s.combo = 0;
    finishTurn(s, false, false);
  }
}

function removeCells(s, initialCells, bankCount, meta = {}) {
  const queue = [...initialCells];
  const removedMap = new Map();
  let crownCount = 0;
  let volatileCount = 0;

  while (queue.length > 0) {
    const cell = queue.shift();
    const k = cellKey(cell.row, cell.col);
    if (removedMap.has(k) || !s.grid.has(k)) continue;
    removedMap.set(k, cell);
    s.grid.delete(k);

    const pos = cellToWorld(cell.row, cell.col, s.ceilingY);
    const tint = cell.type === CELL_STONE
      ? '#9aa3b2'
      : cell.type === CELL_CROWN
        ? '#ffd966'
        : cell.type === CELL_VOLATILE
          ? '#ff7a33'
          : ORB_COLORS[Math.max(0, cell.color)].main;
    spawnPopBurst(s.fx, pos.x, pos.y, tint, s.rng, cell.type === CELL_CROWN ? 16 : 9, cell.type === CELL_CROWN ? 1.25 : 0.95);

    if (cell.type === CELL_CROWN) {
      crownCount++;
      s.crownsClaimed++;
      addCharge(s, CHARGE.perCrown, 24);
      spawnPopup(s.fx, pos.x, pos.y - 28, `CROWN +${SCORE.crownBonus * scoreMult(s)}`, '#ffe57a', 21, 1.25);
    } else if (cell.type === CELL_VOLATILE) {
      volatileCount++;
      addCharge(s, CHARGE.perVolatile, 12);
      const chain = collectVolatileBlast(s.grid, cell);
      spawnShockwave(s.fx, pos.x, pos.y, 130, '#ff8636', 9);
      s.audio.volatile?.(true);
      for (const c of chain) queue.push(c);
    }
  }

  const removed = [...removedMap.values()];
  s.orbsPopped += removed.length;

  // Adjacent Frost shells shatter on neighbor pops.
  const { cracked } = damageAdjacentHazards(s.grid, removed, []);
  for (const ev of cracked) {
    const p = cellToWorld(ev.cell.row, ev.cell.col, s.ceilingY);
    spawnPopBurst(s.fx, p.x, p.y, '#9be8ff', s.rng, ev.broken ? 10 : 5, 0.7);
    s.audio.frost?.(ev.broken);
  }

  // Trigger avalanche of unanchored floating orbs.
  const floating = findFloatingCells(s.grid);
  if (floating.length > 0) {
    for (let i = 0; i < floating.length; i++) {
      const f = floating[i];
      const pos = cellToWorld(f.row, f.col, s.ceilingY);
      s.grid.delete(cellKey(f.row, f.col));
      const tint = f.type === CELL_STONE
        ? '#9aa3b2'
        : f.type === CELL_CROWN
          ? '#ffd966'
          : ORB_COLORS[Math.max(0, f.color)].main;
      s.drops.push({
        x: pos.x,
        y: pos.y,
        vx: s.rng.range(-120, 120),
        vy: s.rng.range(-190, -50),
        color: f.color,
        type: f.type,
        tint,
        rot: 0,
        vrot: s.rng.range(-4, 4),
      });
    }
    s.audio.avalanche?.(floating.length);
    if (floating.length >= 4) {
      spawnPopup(s.fx, CANNON_X, DANGER_Y - 110, `AVALANCHE ×${floating.length}!`, '#ffd97a', 23, 1.3, true);
      addShake(s.fx, 7, 0.22);
    }
  }

  // Compute score with explicit bank & bomb risk-reward multipliers.
  const comboMult = meta.isBomb ? 1 : 1 + Math.max(0, s.combo - 1) * 0.35;
  const bankMult = 1 + bankCount * SCORE.bankBonusPerBounce;
  const rawPts =
    removed.length * SCORE.popBase * comboMult * bankMult +
    crownCount * SCORE.crownBonus +
    volatileCount * SCORE.volatileBonus;
  const totalPts = Math.round(rawPts * scoreMult(s));
  s.score += totalPts;
  updateBestScore(s);

  if (!meta.isBomb) {
    addCharge(s, removed.length * CHARGE.perPop, removed.length * CHARGE.overdrivePerPop);
  } else {
    addCharge(s, removed.length * 2.2, removed.length * 1.4);
  }
  return totalPts;
}

function finishTurn(s, hadPop, isComboHit) {
  // Check stage victory before ceiling press so clearing the board always rewards the player.
  if (countRemovableOrbs(s.grid) === 0) {
    // Drop any leftover Stone anchors dramatically.
    for (const cell of [...s.grid.values()]) {
      const p = cellToWorld(cell.row, cell.col, s.ceilingY);
      s.grid.delete(cellKey(cell.row, cell.col));
      s.drops.push({
        x: p.x, y: p.y, vx: s.rng.range(-90, 90), vy: -140,
        color: -1, type: CELL_STONE, tint: '#9aa3b2', rot: 0, vrot: 3,
      });
    }
    triggerStageClear(s);
    return;
  }

  // Advance queue using fair remaining colors.
  s.currentColor = s.nextColor;
  const avail = remainingColors(s.grid);
  if (avail.length > 0 && !avail.includes(s.currentColor)) {
    s.currentColor = s.rng.pick(avail);
  }
  s.nextColor = pickFairColor(s, s.currentColor);

  // Ceiling pressure mechanics (Cryo Lock suspends pressure).
  if (s.cryoShotsLeft > 0) {
    s.cryoShotsLeft = Math.max(0, s.cryoShotsLeft - 1);
  } else if (!hadPop) {
    s.pressCountdown -= 1;
    if (s.pressCountdown <= 0) {
      s.pressRows += 1;
      s.ceilingTargetY += CELL_DY;
      s.pressCountdown = Math.max(4, s.pressMax - Math.floor(s.pressRows / 3));
      addShake(s.fx, 8, 0.24);
      spawnPopup(s.fx, CANNON_X, s.ceilingTargetY + 42, 'PRESS ADVANCE!', '#ff9d80', 22, 1.15);
      s.audio.press?.();
    }
  } else if (isComboHit && s.combo >= 2 && s.pressCountdown < s.pressMax) {
    s.pressCountdown += 1;
  }

  // Check lose state after ceiling target shift.
  if (lowestOrbY(s.grid, s.ceilingTargetY) >= DANGER_Y) {
    triggerGameOver(s);
  }
}

function triggerStageClear(s) {
  const clearBonus = Math.round(
    (SCORE.stageClearBase + s.stageIndex * 450 + s.pressCountdown * SCORE.unusedPressShotBonus) * scoreMult(s)
  );
  s.stageBonus = clearBonus;
  s.score += clearBonus;
  updateBestScore(s);
  spawnConfetti(s.fx, s.rng, 58);
  addScreenFlash(s.fx, '#ffe594', 0.3);
  s.audio.stageClear?.();

  if (s.mode === 'campaign' && s.stageIndex >= TOTAL_CAMPAIGN_STAGES) {
    s.screen = SCREEN_VICTORY;
  } else {
    s.screen = SCREEN_STAGE_CLEAR;
  }
}

function triggerGameOver(s) {
  s.screen = SCREEN_OVER;
  s.shot = null;
  s.equippedSpecial = null;
  updateBestScore(s);
  addShake(s.fx, 12, 0.36);
  addScreenFlash(s.fx, '#ff5964', 0.34);
  s.audio.gameOver?.();
}

function addScore(s, pts, x, y, text, color, size) {
  s.score += pts;
  updateBestScore(s);
  spawnPopup(s.fx, x, y, text, color, size, 1.0);
}

function addCharge(s, specialPts, overdrivePts) {
  s.specialCharge = Math.min(SPECIAL_MAX, s.specialCharge + specialPts);
  if (s.overdriveTimer <= 0) {
    s.overdrive = Math.min(OVERDRIVE_MAX, s.overdrive + overdrivePts);
    if (s.overdrive >= OVERDRIVE_MAX) {
      s.overdriveTimer = OVERDRIVE_DURATION;
      addScreenFlash(s.fx, '#ffe17d', 0.34);
      spawnPopup(s.fx, CANNON_X, DANGER_Y - 56, 'HELIOS 9000 OVERDRIVE ×2', '#fff0a3', 20, 1.5, true);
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
  const pool = avoid >= 0 && avail.length > 2 && s.rng.next() < 0.45
    ? avail.filter((c) => c !== avoid)
    : avail;
  return s.rng.pick(pool);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function loadBestScore() {
  try {
    const raw = window.localStorage?.getItem(STORAGE_KEY_BEST);
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
  } catch {
    return 0;
  }
}

function updateBestScore(s) {
  if (s.score > s.bestScore) {
    s.bestScore = s.score;
    try {
      window.localStorage?.setItem(STORAGE_KEY_BEST, String(s.bestScore));
    } catch {
      // Ignore storage errors in sandboxed/offline iframes.
    }
  }
}
