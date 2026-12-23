// Distinct special ball mechanics and board hazard reactions with explicit risk-reward trade-offs.

import {
  CELL_FROST,
  CELL_NORMAL,
  CELL_PRISM,
  CELL_STONE,
  CELL_VOLATILE,
  SPECIALS,
} from './config.js';
import {
  cellKey,
  cellToWorld,
  findColorCluster,
  neighborsOf,
} from './grid.js';

export function getSpecialDefinition(id) {
  return SPECIALS[id] ?? null;
}

/** Solar Bomb: clears everything (including Stone & Frost) inside blast radius, at the cost of chain combo bonus. */
export function collectBombTargets(gridMap, centerX, centerY, ceilingY) {
  const radius = SPECIALS.bomb.blastRadius;
  const r2 = radius * radius;
  const targets = [];
  for (const cell of gridMap.values()) {
    const pos = cellToWorld(cell.row, cell.col, ceilingY);
    const dx = pos.x - centerX;
    const dy = pos.y - centerY;
    if (dx * dx + dy * dy <= r2) targets.push(cell);
  }
  return targets;
}

/** Prism Wildcard: matches and pops every color cluster touching the impact cell (weak against Stone/Frost). */
export function collectPrismTargets(gridMap, snapRow, snapCol) {
  const found = new Map();
  const adj = neighborsOf(snapRow, snapCol);
  const colorsHit = new Set();

  for (let i = 0; i < adj.length; i++) {
    const nb = gridMap.get(cellKey(adj[i][0], adj[i][1]));
    if (!nb || nb.type === CELL_STONE || nb.type === CELL_FROST) continue;
    if (nb.color >= 0 && !colorsHit.has(nb.color)) {
      colorsHit.add(nb.color);
      const cluster = findColorCluster(gridMap, nb.row, nb.col, nb.color);
      for (const c of cluster) found.set(cellKey(c.row, c.col), c);
    } else if (nb.type === 'crown') {
      found.set(cellKey(nb.row, nb.col), nb);
    }
  }
  return { targets: [...found.values()], colorCount: colorsHit.size };
}

/** Collect 2-ring hex chain blast when a Volatile Core detonates. */
export function collectVolatileBlast(gridMap, originCell) {
  const visited = new Set([cellKey(originCell.row, originCell.col)]);
  const ring = [originCell];
  const depth1 = neighborsOf(originCell.row, originCell.col);
  for (let i = 0; i < depth1.length; i++) {
    const k = cellKey(depth1[i][0], depth1[i][1]);
    if (!visited.has(k) && gridMap.has(k)) {
      visited.add(k);
      ring.push(gridMap.get(k));
    }
    const depth2 = neighborsOf(depth1[i][0], depth1[i][1]);
    for (let j = 0; j < depth2.length; j++) {
      const k2 = cellKey(depth2[j][0], depth2[j][1]);
      if (!visited.has(k2) && gridMap.has(k2)) {
        const cand = gridMap.get(k2);
        if (cand.type !== CELL_STONE) {
          visited.add(k2);
          ring.push(cand);
        }
      }
    }
  }
  return ring;
}

/** Apply Prism node conversion: recolors adjacent normal orbs to match the shot color. */
export function convertPrismNeighbors(gridMap, prismCell, targetColor) {
  if (targetColor < 0) return [];
  const converted = [];
  const adj = neighborsOf(prismCell.row, prismCell.col);
  for (let i = 0; i < adj.length; i++) {
    const nb = gridMap.get(cellKey(adj[i][0], adj[i][1]));
    if (nb && nb.type === CELL_NORMAL && nb.color !== targetColor) {
      nb.color = targetColor;
      nb.spawnScale = 0.65;
      converted.push(nb);
    }
  }
  return converted;
}

/** Crack adjacent Frost Seals when a neighbor pops or blasts; return list of cracked/shattered events. */
export function damageAdjacentHazards(gridMap, removedCells, directHitCells = []) {
  const cracked = [];
  const heated = [];
  const checked = new Set();

  const inspect = (cell) => {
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
    } else if (cell.type === CELL_PRISM) {
      cell.pulse += 2;
    }
  };

  for (let i = 0; i < removedCells.length; i++) {
    const adj = neighborsOf(removedCells[i].row, removedCells[i].col);
    for (let j = 0; j < adj.length; j++) {
      const nb = gridMap.get(cellKey(adj[j][0], adj[j][1]));
      if (nb) inspect(nb);
    }
  }

  for (let i = 0; i < directHitCells.length; i++) {
    const cell = directHitCells[i];
    const k = cellKey(cell.row, cell.col);
    if (!gridMap.has(k)) continue;
    if (cell.type === CELL_FROST) {
      inspect(cell);
    } else if (cell.type === CELL_VOLATILE) {
      cell.heat += 1;
      heated.push(cell);
    }
  }

  return { cracked, heated };
}
