// Staggered hexagonal grid math, match flood-fill, floating avalanche search, and objective counts.

import {
  CELL_BOSS,
  CELL_CROWN,
  CELL_DX,
  CELL_DY,
  CELL_FROST,
  CELL_R,
  CELL_STONE,
  CHAMBER_X,
  COLS,
  MAX_ROWS,
} from './config.js';

export function rowCols(row) {
  return row % 2 === 0 ? COLS : COLS - 1;
}

export function cellKey(row, col) {
  return `${row},${col}`;
}

/** Convert hex cell (row, col) to canvas pixel center for current ceilingY. */
export function cellToWorld(row, col, ceilingY) {
  const offset = row % 2 === 0 ? CELL_R : CELL_DX;
  return {
    x: CHAMBER_X + offset + col * CELL_DX,
    y: ceilingY + CELL_R + row * CELL_DY,
  };
}

export function isValidCell(row, col) {
  return row >= 0 && row < MAX_ROWS && col >= 0 && col < rowCols(row);
}

/** Return up to 6 adjacent hex coordinates around (row, col). */
export function neighborsOf(row, col) {
  const d = row % 2 === 0
    ? [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]]
    : [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]];
  const out = [];
  for (let i = 0; i < d.length; i++) {
    const r = row + d[i][0];
    const c = col + d[i][1];
    if (isValidCell(r, c)) out.push([r, c]);
  }
  return out;
}

/** Find the closest unoccupied valid hex slot near world point (x, y). */
export function worldToNearestEmptyCell(x, y, ceilingY, gridMap, preferRowHint = -1) {
  const approxRow = Math.round((y - ceilingY - CELL_R) / CELL_DY);
  let best = null;
  let bestDist = Infinity;
  for (let r = Math.max(0, approxRow - 2); r <= Math.min(MAX_ROWS - 1, approxRow + 2); r++) {
    const limit = rowCols(r);
    const offset = r % 2 === 0 ? CELL_R : CELL_DX;
    const approxCol = Math.round((x - CHAMBER_X - offset) / CELL_DX);
    for (let c = Math.max(0, approxCol - 2); c <= Math.min(limit - 1, approxCol + 2); c++) {
      if (gridMap.has(cellKey(r, c))) continue;
      const pos = cellToWorld(r, c, ceilingY);
      let d2 = (pos.x - x) ** 2 + (pos.y - y) ** 2;
      if (preferRowHint === 0 && r === 0) d2 *= 0.65;
      if (d2 < bestDist) {
        bestDist = d2;
        best = { row: r, col: c, x: pos.x, y: pos.y };
      }
    }
  }
  return best;
}

export function isMatchable(cell, color) {
  if (cell.color !== color) return false;
  return cell.type !== CELL_STONE && cell.type !== CELL_FROST && cell.type !== CELL_CROWN && cell.type !== CELL_BOSS;
}

/** Flood-fill same-color matchable orbs starting from (row, col). */
export function findColorCluster(gridMap, startRow, startCol, targetColor) {
  if (targetColor < 0) return [];
  const visited = new Set([cellKey(startRow, startCol)]);
  const queue = [[startRow, startCol]];
  const cluster = [];
  while (queue.length > 0) {
    const [r, c] = queue.shift();
    const cell = gridMap.get(cellKey(r, c));
    if (!cell || !isMatchable(cell, targetColor)) continue;
    cluster.push(cell);
    for (const [nr, nc] of neighborsOf(r, c)) {
      const nk = cellKey(nr, nc);
      if (visited.has(nk)) continue;
      const next = gridMap.get(nk);
      if (next && isMatchable(next, targetColor)) {
        visited.add(nk);
        queue.push([nr, nc]);
      }
    }
  }
  return cluster;
}

/** Identify every occupied cell no longer anchored to ceiling row 0. */
export function findFloatingCells(gridMap) {
  const anchored = new Set();
  const queue = [];
  for (const cell of gridMap.values()) {
    if (cell.row === 0) {
      const k = cellKey(cell.row, cell.col);
      anchored.add(k);
      queue.push([cell.row, cell.col]);
    }
  }
  while (queue.length > 0) {
    const [r, c] = queue.shift();
    for (const [nr, nc] of neighborsOf(r, c)) {
      const nk = cellKey(nr, nc);
      if (!anchored.has(nk) && gridMap.has(nk)) {
        anchored.add(nk);
        queue.push([nr, nc]);
      }
    }
  }
  const floating = [];
  for (const [k, cell] of gridMap.entries()) {
    if (!anchored.has(k)) floating.push(cell);
  }
  return floating;
}

export function lowestOrbY(gridMap, ceilingY) {
  let maxY = ceilingY;
  for (const cell of gridMap.values()) {
    const pos = cellToWorld(cell.row, cell.col, ceilingY);
    if (pos.y + CELL_R > maxY) maxY = pos.y + CELL_R;
  }
  return maxY;
}

export function remainingColors(gridMap) {
  const colors = new Set();
  for (const cell of gridMap.values()) {
    if (cell.color >= 0 && cell.type !== CELL_STONE && cell.type !== CELL_BOSS) colors.add(cell.color);
  }
  return [...colors];
}

export function countRemovableOrbs(gridMap) {
  let count = 0;
  for (const cell of gridMap.values()) {
    if (cell.type !== CELL_STONE) count++;
  }
  return count;
}

export function countBossSeals(gridMap) {
  let count = 0;
  for (const cell of gridMap.values()) {
    if (cell.type === CELL_BOSS) count++;
  }
  return count;
}
