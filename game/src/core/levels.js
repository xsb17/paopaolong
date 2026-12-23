// 9 handcrafted campaign chambers across 3 sectors, 2 named bosses, and Endless waves.
// Legend: '0'-'5' color orb, 'F' frost seal, 'S' stone anchor, 'V' volatile core,
// 'C' golden crown, 'P' prism node, 'B' boss weak-point seal, '.' empty.

import {
  CELL_BOSS,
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
    index: 1, sector: 'Dawn Wing', name: 'Meridian Arch', colors: 4, pressShots: 7, boss: null,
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
    index: 2, sector: 'Dawn Wing', name: 'Twin Pendulum', colors: 4, pressShots: 6, boss: null,
    rows: [
      '112233001122',
      '1F2330011F2',
      '22C..00..C22',
      '3V1..11..1V',
      '3300.22.0033',
      '.221.33.122',
      '..00.FF.00..',
    ],
  },
  {
    index: 3, sector: 'Dawn Wing', name: 'Iron Vault', colors: 5, pressShots: 6, boss: null,
    rows: [
      '001122334400',
      '0S1C233C4S0',
      '011F2233F440',
      '22V334400V2',
      '.3344112233.',
      '.44F0011F44',
      '..002..200..',
    ],
  },
  {
    index: 4, sector: 'Prism Nave', name: 'Sunburst Choir', colors: 5, pressShots: 6, boss: null,
    rows: [
      '440011223344',
      '4C0F122F3C4',
      '0011P22P3300',
      '1V22334400V',
      '11F33S44F221',
      '.2244001122',
      '..33V22V33..',
    ],
  },
  {
    index: 5, sector: 'Prism Nave', name: 'Solar Astrolabe', colors: 5, pressShots: 6,
    boss: { name: 'SOLAR ASTROLABE', title: 'MID-BOSS · 3 SEALS', totalSeals: 3 },
    rows: [
      '0011S22S3344',
      '0S1B233B4S0',
      '22F33C44F112',
      '3V00P11P22V',
      '4411.BB.3300',
      '.22F.00.F44',
      '..33112233..',
    ],
  },
  {
    index: 6, sector: 'Prism Nave', name: 'Refractor Gallery', colors: 5, pressShots: 5, boss: null,
    rows: [
      '334400112233',
      '3P4F0C1F2P3',
      '0022S33S4411',
      '11V44..00V2',
      '.2233114422.',
      '.00F2233F11',
      '..44P..P00..',
    ],
  },
  {
    index: 7, sector: 'Eclipse Dome', name: 'Glass Bastion', colors: 6, pressShots: 5, boss: null,
    rows: [
      '001122334455',
      '0S1F2C3F4S5',
      '55V001122V44',
      '44F22S33F11',
      '3300P44P5522',
      '.2211..0033',
      '..44V55V11..',
    ],
  },
  {
    index: 8, sector: 'Eclipse Dome', name: 'Horizon Spire', colors: 6, pressShots: 5, boss: null,
    rows: [
      '550011223344',
      '5C0S1P2S3C4',
      '44F223344F55',
      '3V11005522V',
      '22S44C11S003',
      '.11F3355F44',
      '..0022..11..',
    ],
  },
  {
    index: 9, sector: 'Eclipse Dome', name: 'Eclipse Corona', colors: 6, pressShots: 5,
    boss: { name: 'ECLIPSE CORONA', title: 'FINAL BOSS · 4 SEALS', totalSeals: 4 },
    rows: [
      '0011S22S3344',
      '0B1C255C3B4',
      '55V22P33V440',
      '4F11S..S00F',
      '3300B11B2255',
      '.22F4433F11',
      '..55C..C00..',
    ],
  },
];

export const TOTAL_CAMPAIGN_STAGES = STAGES.length;

export function rowWidth(row) {
  return row % 2 === 0 ? COLS : COLS - 1;
}

export function buildStageCells(stageIndex, rng, mode = 'campaign') {
  if (stageIndex >= 1 && stageIndex <= STAGES.length) {
    const def = STAGES[stageIndex - 1];
    const cells = decodeRows(def.rows, def.colors, rng);
    if (def.boss) {
      const actualSeals = cells.filter((c) => c.type === CELL_BOSS).length;
      return {
        stage: { ...def, boss: { ...def.boss, totalSeals: actualSeals } },
        cells,
      };
    }
    return { stage: def, cells };
  }
  return buildEndlessStage(stageIndex, rng, mode);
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
      } else if (ch === 'B') {
        cells.push(makeCell(r, c, -1, CELL_BOSS, 2));
      }
    }
  }
  return cells;
}

function buildEndlessStage(stageIndex, rng) {
  const wave = stageIndex - STAGES.length;
  const colorCount = Math.min(6, 5 + Math.floor(wave / 2));
  const rowCount = Math.min(8, 7 + Math.floor(wave / 3));
  const pressShots = Math.max(4, 5 - Math.floor(wave / 4));
  const cells = [];
  const names = ['Zenith', 'Corona', 'Parallax', 'Apogee', 'Solstice'];
  for (let r = 0; r < rowCount; r++) {
    const width = rowWidth(r);
    const half = Math.ceil(width / 2);
    for (let c = 0; c < half; c++) {
      const mirrorC = width - 1 - c;
      if (r >= 5 && c < 2 && rng.next() < 0.45) continue;
      const roll = rng.next();
      let type = CELL_NORMAL;
      let hp = 1;
      let color = rng.int(0, colorCount - 1);
      if (r === 1 && c === Math.floor(half / 2)) {
        type = CELL_CROWN; color = 1;
      } else if (r === 2 && roll < 0.16) {
        type = CELL_STONE; color = -1; hp = 99;
      } else if (roll < 0.1) {
        type = CELL_VOLATILE;
      } else if (roll < 0.22) {
        type = CELL_FROST; hp = 2;
      } else if (roll < 0.27 && r >= 2) {
        type = CELL_PRISM;
      }
      cells.push(makeCell(r, c, color, type, hp));
      if (mirrorC !== c) cells.push(makeCell(r, mirrorC, color, type, hp));
    }
  }
  return {
    stage: {
      index: stageIndex,
      sector: 'Endless Vault',
      name: `${names[(wave - 1) % names.length]} ${stageIndex}`,
      colors: colorCount,
      pressShots,
      boss: null,
      rows: [],
    },
    cells,
  };
}

export function makeCell(row, col, color, type = CELL_NORMAL, hp = 1) {
  return { row, col, color, type, hp, heat: 0, rippleX: 0, rippleY: 0, pulse: 0, spawnScale: 1 };
}
