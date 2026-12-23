// Distinct special ball mechanics, board hazards, and Boss Weak-Point Seal reactions.

import {
  CELL_BOSS,
  CELL_FROST,
  CELL_NORMAL,
  CELL_PRISM,
  CELL_STONE,
  CELL_VOLATILE,
  SPECIALS,
} from './config.js';
import { cellKey, cellToWorld, findColorCluster, neighborsOf } from './grid.js';

export function collectBombTargets(gridMap, centerX, centerY, ceilingY) {
  const r2 = SPECIALS.bomb.blastRadius ** 2;
  const targets = [];
  for (const cell of gridMap.values()) {
    const pos = cellToWorld(cell.row, cell.col, ceilingY);
    if ((pos.x - centerX) ** 2 + (pos.y - centerY) ** 2 <= r2) targets.push(cell);
  }
  return targets;
}

export function collectPrismTargets(gridMap, snapRow, snapCol) {
  const found = new Map();
  const colorsHit = new Set();
  for (const [nr, nc] of neighborsOf(snapRow, snapCol)) {
    const nb = gridMap.get(cellKey(nr, nc));
    if (!nb || nb.type === CELL_STONE || nb.type === CELL_FROST) continue;
    if (nb.type === CELL_BOSS || nb.type === 'crown') {
      found.set(cellKey(nb.row, nb.col), nb);
    } else if (nb.color >= 0 && !colorsHit.has(nb.color)) {
      colorsHit.add(nb.color);
      for (const c of findColorCluster(gridMap, nb.row, nb.col, nb.color)) {
        found.set(cellKey(c.row, c.col), c);
      }
    }
  }
  return { targets: [...found.values()], colorCount: colorsHit.size };
}

export function collectVolatileBlast(gridMap, originCell) {
  const visited = new Set([cellKey(originCell.row, originCell.col)]);
  const ring = [originCell];
  for (const [r1, c1] of neighborsOf(originCell.row, originCell.col)) {
    const k1 = cellKey(r1, c1);
    if (!visited.has(k1) && gridMap.has(k1)) {
      visited.add(k1);
      ring.push(gridMap.get(k1));
    }
    for (const [r2, c2] of neighborsOf(r1, c1)) {
      const k2 = cellKey(r2, c2);
      if (!visited.has(k2) && gridMap.has(k2) && gridMap.get(k2).type !== CELL_STONE) {
        visited.add(k2);
        ring.push(gridMap.get(k2));
      }
    }
  }
  return ring;
}

export function convertPrismNeighbors(gridMap, prismCell, targetColor) {
  if (targetColor < 0) return [];
  const converted = [];
  for (const [nr, nc] of neighborsOf(prismCell.row, prismCell.col)) {
    const nb = gridMap.get(cellKey(nr, nc));
    if (nb && nb.type === CELL_NORMAL && nb.color !== targetColor) {
      nb.color = targetColor;
      nb.spawnScale = 0.65;
      converted.push(nb);
    }
  }
  return converted;
}

/** Crack Frost Shells, heat Volatile Cores, and damage Boss Weak-Point Seals on neighbor pops/hits. */
export function damageAdjacentHazards(gridMap, removedCells, directHitCells = [], moltenBank = false) {
  const cracked = [];
  const heated = [];
  const bossHits = [];
  const checked = new Set();

  const inspect = (cell, fromDirect) => {
    const k = cellKey(cell.row, cell.col);
    if (checked.has(k) || !gridMap.has(k)) return;
    checked.add(k);
    if (cell.type === CELL_FROST) {
      cell.hp -= 1;
      if (cell.hp <= 1) {
        cell.type = CELL_NORMAL;
        cell.spawnScale = 0.8;
        cracked.push({ cell, broken: true });
      } else {
        cracked.push({ cell, broken: false });
      }
    } else if (cell.type === CELL_BOSS) {
      cell.hp -= 1;
      bossHits.push({ cell, broken: cell.hp <= 0 });
    } else if (cell.type === CELL_PRISM) {
      cell.pulse += 2;
    } else if (fromDirect && cell.type === CELL_VOLATILE) {
      cell.heat += 1;
      heated.push(cell);
    }
  };

  for (const r of removedCells) {
    for (const [nr, nc] of neighborsOf(r.row, r.col)) {
      const nb = gridMap.get(cellKey(nr, nc));
      if (nb) inspect(nb, false);
    }
  }

  for (const cell of directHitCells) {
    inspect(cell, true);
    if (moltenBank) {
      for (const [nr, nc] of neighborsOf(cell.row, cell.col)) {
        const nb = gridMap.get(cellKey(nr, nc));
        if (nb && nb.type === CELL_FROST) inspect(nb, false);
      }
    }
  }
  return { cracked, heated, bossHits };
}
