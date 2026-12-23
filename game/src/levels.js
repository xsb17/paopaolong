// Handcrafted architectural formations for Campaign stages 1-5 and procedural Endless waves.
// Legend: '0'-'5' = color orb, 'F' = frost-sealed orb, 'S' = stone anchor, 'V' = volatile core,
// 'C' = golden crown bounty, 'P' = prism node, '.' = empty cell.

import {
  CELL_CROWN,
  CELL_FROST,
  CELL_NORMAL,
  CELL_PRISM,
  CELL_STONE,
  CELL_VOLATILE,
  COLS,
} from './config.js';

export const STAGES = [
  {
    index: 1,
    name: 'Meridian Arch',
    colors: 4,
    pressShots: 7,
    hint: 'Bank off walls to reach the twin crowns',
    rows: [
      '001122330011',
      '01122330011',
      '00C33..22C00',
      '.1223..3221',
      '..1V0..0V1..',
      '..331..133.',
      '...22..22...',
    ],
  },
  {
    index: 2,
    name: 'Twin Pendulum',
    colors: 4,
    pressShots: 6,
    hint: 'Pop beside Volatile Cores for chain blasts',
    rows: [
      '112233001122',
      '1F2330011F2',
      '22C..00..C22',
      '3V1..11..1V',
      '3300.22.0033',
      '.221.33.122',
      '..00.FF.00..',
      '..11....11.',
    ],
  },
  {
    index: 3,
    name: 'Iron Vault',
    colors: 5,
    pressShots: 6,
    hint: 'Sever Stone anchors to trigger avalanches',
    rows: [
      '001122334400',
      '0S1C233C4S0',
      '011F2233F440',
      '22V334400V2',
      '.3344112233.',
      '.44F0011F44',
      '..002..200..',
      '..113..311.',
    ],
  },
  {
    index: 4,
    name: 'Astral Vortex',
    colors: 5,
    pressShots: 5,
    hint: 'Hit Prism nodes to convert adjacent rings',
    rows: [
      '440011223344',
      '4C0F122F3C4',
      '0011P22P3300',
      '1V22334400V',
      '11F33S44F221',
      '.2244001122',
      '..33V22V33..',
      '..44011044.',
    ],
  },
  {
    index: 5,
    name: 'Eclipse Spire',
    colors: 6,
    pressShots: 5,
    hint: 'Balance Bomb, Laser, and Cryo under pressure',
    rows: [
      '001122334455',
      '0S1C2P3P4C5',
      '55V112233V44',
      '4F22S33S22F',
      '3344C55C0011',
      '.22F0011F55',
      '.11V3344V22.',
      '..00552200.',
    ],
  },
];

export const TOTAL_CAMPAIGN_STAGES = STAGES.length;

export function rowWidth(row) {
  return row % 2 === 0 ? COLS : COLS - 1;
}

/** Build a populated cell array for a stage index (1-based). Endless waves scale past Stage 5. */
export function buildStageCells(stageIndex, rng, mode = 'campaign') {
  if (mode === 'campaign' && stageIndex >= 1 && stageIndex <= STAGES.length) {
    const def = STAGES[stageIndex - 1];
    return {
      stage: def,
      cells: decodeRows(def.rows, def.colors, rng),
    };
  }
  if (stageIndex <= STAGES.length) {
    const def = STAGES[stageIndex - 1];
    return {
      stage: def,
      cells: decodeRows(def.rows, def.colors, rng),
    };
  }
  return buildEndlessStage(stageIndex, rng);
}

function decodeRows(rows, colorCount, rng) {
  const cells = [];
  for (let r = 0; r < rows.length; r++) {
    const line = rows[r];
    const width = rowWidth(r);
    for (let c = 0; c < width; c++) {
      const ch = line[c] ?? '.';
      if (ch === '.') continue;
      if (ch >= '0' && ch <= '5') {
        cells.push(makeCell(r, c, Number(ch) % colorCount, CELL_NORMAL, 1));
      } else if (ch === 'F') {
        cells.push(makeCell(r, c, rng.int(0, colorCount - 1), CELL_FROST, 2));
      } else if (ch === 'S') {
        cells.push(makeCell(r, c, -1, CELL_STONE, 99));
      } else if (ch === 'V') {
        cells.push(makeCell(r, c, rng.int(0, colorCount - 1), CELL_VOLATILE, 1));
      } else if (ch === 'C') {
        cells.push(makeCell(r, c, 1, CELL_CROWN, 1));
      } else if (ch === 'P') {
        cells.push(makeCell(r, c, rng.int(0, colorCount - 1), CELL_PRISM, 1));
      }
    }
  }
  return cells;
}

function buildEndlessStage(stageIndex, rng) {
  const wave = stageIndex - STAGES.length;
  const colorCount = Math.min(6, 5 + Math.floor(wave / 2));
  const rowCount = Math.min(9, 7 + Math.floor(wave / 2));
  const pressShots = Math.max(4, 6 - Math.floor(wave / 3));
  const cells = [];
  const names = ['Zenith', 'Corona', 'Parallax', 'Apogee', 'Perihelion', 'Solstice'];
  for (let r = 0; r < rowCount; r++) {
    const width = rowWidth(r);
    const half = Math.ceil(width / 2);
    for (let c = 0; c < half; c++) {
      const mirrorC = width - 1 - c;
      const carve = r >= 4 && c < 2 && rng.next() < 0.45;
      if (carve) continue;
      const roll = rng.next();
      let type = CELL_NORMAL;
      let hp = 1;
      let color = rng.int(0, colorCount - 1);
      if (r === 1 && c === Math.floor(half / 2)) {
        type = CELL_CROWN;
        color = 1;
      } else if (r === 2 && roll < 0.16) {
        type = CELL_STONE;
        color = -1;
        hp = 99;
      } else if (roll < 0.1) {
        type = CELL_VOLATILE;
      } else if (roll < 0.22) {
        type = CELL_FROST;
        hp = 2;
      } else if (roll < 0.27 && r >= 2) {
        type = CELL_PRISM;
      }
      cells.push(makeCell(r, c, color, type, hp));
      if (mirrorC !== c) {
        cells.push(makeCell(r, mirrorC, color, type, hp));
      }
    }
  }
  return {
    stage: {
      index: stageIndex,
      name: `${names[(wave - 1) % names.length]} ${stageIndex}`,
      colors: colorCount,
      pressShots,
      hint: `Endless wave ${stageIndex} — pressure rising`,
      rows: [],
    },
    cells,
  };
}

export function makeCell(row, col, color, type = CELL_NORMAL, hp = 1) {
  return {
    row,
    col,
    color,
    type,
    hp,
    heat: 0,
    rippleX: 0,
    rippleY: 0,
    pulse: 0,
    spawnScale: 1,
  };
}
