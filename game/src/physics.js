// Sub-stepped projectile physics, elastic wall rebounds, aim raycaster, laser path, and falling drops.

import {
  AIM_COLLIDE_R,
  BUCKET_MULTIPLIERS,
  BUCKET_Y,
  CANNON_X,
  CANNON_Y,
  CELL_R,
  CHAMBER_W,
  CHAMBER_X,
  GRAVITY,
  MAX_SUBSTEPS,
  SHOT_COLLIDE_R,
  SHOT_SPEED,
} from './config.js';
import {
  cellKey,
  cellToWorld,
  findColorCluster,
  findFloatingCells,
  worldToNearestEmptyCell,
} from './grid.js';

export const LEFT_WALL = CHAMBER_X + CELL_R;
export const RIGHT_WALL = CHAMBER_X + CHAMBER_W - CELL_R;

/** Trace a predictive ballistic guide line using the exact wall-rebound and hit math of live shots. */
export function traceAimPath(angle, ceilingY, gridMap, maxBounces = 2, activeColor = -1, specialId = null) {
  const stepLen = 5.5;
  const maxSteps = 340;
  let x = CANNON_X;
  let y = CANNON_Y;
  let vx = Math.cos(angle);
  let vy = Math.sin(angle);
  if (vy > -0.1) vy = -0.1;

  const segments = [{ x, y }];
  const bouncePoints = [];
  let bounces = 0;
  let hitCell = null;
  let hitCeiling = false;
  const collideR = AIM_COLLIDE_R + CELL_R - 1;
  const collideR2 = collideR * collideR;

  for (let i = 0; i < maxSteps; i++) {
    x += vx * stepLen;
    y += vy * stepLen;

    if (x <= LEFT_WALL) {
      x = LEFT_WALL + (LEFT_WALL - x);
      vx = Math.abs(vx);
      bounces++;
      segments.push({ x: LEFT_WALL, y });
      bouncePoints.push({ x: LEFT_WALL, y, wall: 'left', index: bounces });
      if (bounces > maxBounces) break;
    } else if (x >= RIGHT_WALL) {
      x = RIGHT_WALL - (x - RIGHT_WALL);
      vx = -Math.abs(vx);
      bounces++;
      segments.push({ x: RIGHT_WALL, y });
      bouncePoints.push({ x: RIGHT_WALL, y, wall: 'right', index: bounces });
      if (bounces > maxBounces) break;
    }

    if (y <= ceilingY + CELL_R) {
      y = ceilingY + CELL_R;
      hitCeiling = true;
      break;
    }

    let collided = null;
    for (const cell of gridMap.values()) {
      const pos = cellToWorld(cell.row, cell.col, ceilingY);
      const dx = pos.x - x;
      const dy = pos.y - y;
      if (dx * dx + dy * dy <= collideR2) {
        collided = cell;
        break;
      }
    }
    if (collided) {
      hitCell = collided;
      break;
    }
  }

  segments.push({ x, y });
  const snap = (hitCell || hitCeiling)
    ? worldToNearestEmptyCell(x, y, ceilingY, gridMap, hitCeiling ? 0 : -1)
    : null;

  const previewKeys = [];
  const previewDropKeys = [];
  if (snap && !specialId && activeColor >= 0) {
    const temp = new Map(gridMap);
    const dummy = { row: snap.row, col: snap.col, color: activeColor, type: 'normal', hp: 1 };
    temp.set(cellKey(snap.row, snap.col), dummy);
    const cluster = findColorCluster(temp, snap.row, snap.col, activeColor);
    if (cluster.length >= 3) {
      for (const c of cluster) {
        const k = cellKey(c.row, c.col);
        if (k !== cellKey(snap.row, snap.col)) {
          previewKeys.push(k);
          temp.delete(k);
        }
      }
      temp.delete(cellKey(snap.row, snap.col));
      const drops = findFloatingCells(temp);
      for (const d of drops) previewDropKeys.push(cellKey(d.row, d.col));
    }
  }

  return {
    segments,
    bouncePoints,
    hitPoint: { x, y },
    hitCell,
    hitCeiling,
    snap,
    bounces,
    previewKeys,
    previewDropKeys,
  };
}

/** Trace a Helios Laser beam that pierces up to `maxHits` orbs and rebounds once off a wall. */
export function traceLaserPath(angle, ceilingY, gridMap, maxHits = 6) {
  const stepLen = 5;
  const maxSteps = 260;
  let x = CANNON_X;
  let y = CANNON_Y;
  let vx = Math.cos(angle);
  let vy = Math.sin(angle);
  let bounces = 0;

  const points = [{ x, y }];
  const hitSet = new Set();
  const hitCells = [];
  const bouncePoints = [];
  const hitR2 = (CELL_R * 1.15) ** 2;

  for (let i = 0; i < maxSteps; i++) {
    x += vx * stepLen;
    y += vy * stepLen;

    if (x <= CHAMBER_X + 6) {
      if (bounces >= 1) {
        points.push({ x: CHAMBER_X + 6, y });
        break;
      }
      x = CHAMBER_X + 6;
      vx = Math.abs(vx);
      bounces++;
      points.push({ x, y });
      bouncePoints.push({ x, y, wall: 'left' });
    } else if (x >= CHAMBER_X + CHAMBER_W - 6) {
      if (bounces >= 1) {
        points.push({ x: CHAMBER_X + CHAMBER_W - 6, y });
        break;
      }
      x = CHAMBER_X + CHAMBER_W - 6;
      vx = -Math.abs(vx);
      bounces++;
      points.push({ x, y });
      bouncePoints.push({ x, y, wall: 'right' });
    }

    if (y <= ceilingY + 4) {
      points.push({ x, y: ceilingY + 4 });
      break;
    }

    for (const [k, cell] of gridMap.entries()) {
      if (hitSet.has(k)) continue;
      const pos = cellToWorld(cell.row, cell.col, ceilingY);
      const dx = pos.x - x;
      const dy = pos.y - y;
      if (dx * dx + dy * dy <= hitR2) {
        hitSet.add(k);
        hitCells.push({ cell, x: pos.x, y: pos.y });
        if (hitCells.length >= maxHits) {
          points.push({ x, y });
          return { points, hitCells, bouncePoints };
        }
      }
    }
  }
  points.push({ x, y });
  return { points, hitCells, bouncePoints };
}

/** Advance a live ballistic orb with sub-stepping to eliminate tunneling at high speeds. */
export function stepProjectile(shot, dt, ceilingY, gridMap) {
  const events = {
    bounces: [],
    collided: null,
    hitCeiling: false,
  };
  const speed = Math.hypot(shot.vx, shot.vy) || SHOT_SPEED;
  const moveDist = speed * dt;
  const substeps = Math.max(1, Math.min(MAX_SUBSTEPS, Math.ceil(moveDist / 6)));
  const subDt = dt / substeps;
  const collideR = SHOT_COLLIDE_R + CELL_R - 1;
  const collideR2 = collideR * collideR;

  for (let s = 0; s < substeps; s++) {
    shot.x += shot.vx * subDt;
    shot.y += shot.vy * subDt;

    if (shot.x <= LEFT_WALL) {
      shot.x = LEFT_WALL + (LEFT_WALL - shot.x);
      shot.vx = Math.abs(shot.vx);
      shot.bounces++;
      shot.squash = 0.28;
      shot.squashAxis = 'x';
      events.bounces.push({ x: LEFT_WALL, y: shot.y, wall: 'left', index: shot.bounces });
    } else if (shot.x >= RIGHT_WALL) {
      shot.x = RIGHT_WALL - (shot.x - RIGHT_WALL);
      shot.vx = -Math.abs(shot.vx);
      shot.bounces++;
      shot.squash = 0.28;
      shot.squashAxis = 'x';
      events.bounces.push({ x: RIGHT_WALL, y: shot.y, wall: 'right', index: shot.bounces });
    }

    if (shot.y <= ceilingY + CELL_R) {
      shot.y = ceilingY + CELL_R;
      events.hitCeiling = true;
      break;
    }

    let hit = null;
    let bestD2 = Infinity;
    for (const cell of gridMap.values()) {
      const pos = cellToWorld(cell.row, cell.col, ceilingY);
      const dx = pos.x - shot.x;
      const dy = pos.y - shot.y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= collideR2 && d2 < bestD2) {
        bestD2 = d2;
        hit = cell;
      }
    }
    if (hit) {
      events.collided = hit;
      break;
    }
  }

  // Record smooth luminous trail samples.
  shot.trail.push({ x: shot.x, y: shot.y });
  if (shot.trail.length > 20) shot.trail.shift();
  shot.squash = Math.max(0, (shot.squash || 0) - dt * 2.4);

  return events;
}

/** Determine which bottom catch bucket multiplier an x position falls into. */
export function bucketIndexAt(x) {
  const n = BUCKET_MULTIPLIERS.length;
  const rel = (x - CHAMBER_X) / CHAMBER_W;
  return Math.max(0, Math.min(n - 1, Math.floor(rel * n)));
}

/** Integrate falling disconnected orbs with wall bounce until caught in bottom score buckets. */
export function stepFallingDrops(drops, dt, onCatch) {
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.vy += GRAVITY * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.rot += d.vrot * dt;

    if (d.x < LEFT_WALL) {
      d.x = LEFT_WALL;
      d.vx = Math.abs(d.vx) * 0.72;
    } else if (d.x > RIGHT_WALL) {
      d.x = RIGHT_WALL;
      d.vx = -Math.abs(d.vx) * 0.72;
    }

    if (d.y >= BUCKET_Y + 6) {
      const idx = bucketIndexAt(d.x);
      onCatch(d, idx, BUCKET_MULTIPLIERS[idx]);
      drops.splice(i, 1);
    }
  }
}

/** Gently damp neighbor elastic impact ripples across the hex canopy. */
export function stepOrbRipples(gridMap, dt) {
  const decay = Math.exp(-dt * 11);
  for (const cell of gridMap.values()) {
    if (Math.abs(cell.rippleX) > 0.05 || Math.abs(cell.rippleY) > 0.05) {
      cell.rippleX *= decay;
      cell.rippleY *= decay;
    } else {
      cell.rippleX = 0;
      cell.rippleY = 0;
    }
    if (cell.spawnScale < 1) {
      cell.spawnScale = Math.min(1, cell.spawnScale + dt * 5.2);
    }
    cell.pulse += dt * 3.2;
  }
}

/** Transmit radial impact jiggle to orbs near a collision point. */
export function applyImpactRipple(gridMap, ceilingY, x, y, strength = 7) {
  const maxDist = CELL_R * 5.4;
  for (const cell of gridMap.values()) {
    const pos = cellToWorld(cell.row, cell.col, ceilingY);
    const dx = pos.x - x;
    const dy = pos.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1 && dist < maxDist) {
      const falloff = 1 - dist / maxDist;
      const push = strength * falloff * falloff;
      cell.rippleX += (dx / dist) * push;
      cell.rippleY += (dy / dist) * push;
    }
  }
}
