// Staggered hexagonal grid coordinate math, connectivity BFS, match detection, and drop search.

import {
  CELL_CROWN,
  CELL_DX,
  CELL_DY,
  CELL_FROST,
  CELL_NORMAL,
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

export function parseKey(key) {
  const comma = key.indexOf(',');
  return [Number(key.slice(0, comma)), Number(key.slice(comma + 1))];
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
  const even = row % 2 === 0;
  const deltas = even
    ? [
        [0, -1], [0, 1],
        [-1, -1], [-1, 0],
        [1, -1], [1, 0],
      ]
    : [
        [0, -1], [0, 1],
        [-1, 0], [-1, 1],
        [1, 0], [1, 1],
      ];
  const out = [];
  for (let i = 0; i < deltas.length; i++) {
    const r = row + deltas[i][0];
    const c = col + deltas[i][1];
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
      const dx = pos.x - x;
      const dy = pos.y - y;
      let d2 = dx * dx + dy * dy;
      if (preferRowHint === 0 && r === 0) d2 *= 0.65;
      if (d2 < bestDist) {
        bestDist = d2;
        best = { row: r, col: c, x: pos.x, y: pos.y };
      }
    }
  }
  return best;
}

/** Flood-fill same-color matchable orbs starting from (row, col). */
export function findColorCluster(gridMap, startRow, startCol, targetColor) {
  if (targetColor < 0) return [];
  const startKey = cellKey(startRow, startCol);
  const visited = new Set([startKey]);
  const queue = [[startRow, startCol]];
  const cluster = [];

  while (queue.length > 0) {
    const [r, c] = queue.shift();
    const cell = gridMap.get(cellKey(r, c));
    if (!cell || !isMatchable(cell, targetColor)) continue;
    cluster.push(cell);
    const adj = neighborsOf(r, c);
    for (let i = 0; i < adj.length; i++) {
      const [nr, nc] = adj[i];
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

export function isMatchable(cell, color) {
  if (cell.color !== color) return false;
  if (cell.type === CELL_STONE || cell.type === CELL_FROST || cell.type === CELL_CROWN) {
    return false;
  }
  return true;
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
    const adj = neighborsOf(r, c);
    for (let i = 0; i < adj.length; i++) {
      const [nr, nc] = adj[i];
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

/** Compute the lowest occupied pixel Y edge in the chamber. */
export function lowestOrbY(gridMap, ceilingY) {
  let maxY = ceilingY;
  for (const cell of gridMap.values()) {
    const pos = cellToWorld(cell.row, cell.col, ceilingY);
    if (pos.y + CELL_R > maxY) maxY = pos.y + CELL_R;
  }
  return maxY;
}

/** Gather all distinct standard colors still alive on the board (for fair smart queuing). */
export function remainingColors(gridMap) {
  const colors = new Set();
  for (const cell of gridMap.values()) {
    if (cell.color >= 0 && cell.type !== CELL_STONE) {
      colors.add(cell.color);
    }
  }
  return [...colors];
}

/** Count objective orbs (everything except unmatchable Stone anchors). */
export function countRemovableOrbs(gridMap) {
  let count = 0;
  for (const cell of gridMap.values()) {
    if (cell.type !== CELL_STONE) count++;
  }
  return count;
}

/** Collect cells adjacent to any cell in the given list. */
export function uniqueNeighbors(gridMap, cells) {
  const seen = new Set(cells.map((c) => cellKey(c.row, c.col)));
  const out = [];
  for (let i = 0; i < cells.length; i++) {
    const adj = neighborsOf(cells[i].row, cells[i].col);
    for (let j = 0; j < adj.length; j++) {
      const k = cellKey(adj[j][0], adj[j][1]);
      if (seen.has(k)) continue;
      const nb = gridMap.get(k);
      if (nb) {
        seen.add(k);
        out.push(nb);
      }
    }
  }
  return out;
}

export function isNormalColorOrb(cell) {
  return cell.type === CELL_NORMAL;
}
