// Core layout, jewel palette, physics, special-orb, boss, and scoring constants for HELIOS 9000.

export const GAME_TITLE = 'HELIOS 9000';
export const GAME_SUBTITLE = 'SOLAR OBSERVATORY CAMPAIGN';

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const COLS = 12;
export const MAX_ROWS = 14;
export const CELL_R = 23;
export const CELL_DX = CELL_R * 2;
export const CELL_DY = CELL_DX * Math.sqrt(3) * 0.5;

export const CHAMBER_W = COLS * CELL_DX; // 552
export const CHAMBER_H = 668;
export const CHAMBER_X = (VIEW_W - CHAMBER_W) * 0.5; // 364
export const CHAMBER_Y = 26;
export const CHAMBER_BOTTOM = CHAMBER_Y + CHAMBER_H; // 694

export const BUCKET_H = 44;
export const BUCKET_Y = CHAMBER_BOTTOM - BUCKET_H; // 650
export const BUCKET_MULTIPLIERS = [1, 2, 3, 5, 3, 2, 1];

export const CANNON_X = VIEW_W * 0.5;
export const CANNON_Y = 588;
export const CANNON_SWAP_X = CANNON_X + 86;
export const CANNON_SWAP_Y = CANNON_Y + 12;

export const DANGER_Y = CHAMBER_Y + 474; // 500
export const MIN_AIM_ANGLE = -Math.PI + 0.16;
export const MAX_AIM_ANGLE = -0.16;
export const AIM_KEY_SPEED = 1.95;
export const AIM_MICRO_SCALE = 0.32;

export const SHOT_SPEED = 1280;
export const SHOT_COLLIDE_R = CELL_R * 0.87;
export const AIM_COLLIDE_R = CELL_R * 0.87;
export const FIXED_DT = 1 / 60;
export const MAX_SUBSTEPS = 10;
export const GRAVITY = 1080;

export const PRESS_SHOTS_BASE = 6;
export const CRYO_LOCK_SHOTS = 4;
export const OVERDRIVE_DURATION = 8.0;
export const OVERDRIVE_MAX = 100;
export const SPECIAL_MAX = 100;

export const STORAGE_KEY_BEST = 'helios_9000_best_v2';

// High-saturation stained-glass orb palette with distinct inner colorblind-safe emblems.
export const ORB_COLORS = [
  { id: 0, name: 'Ruby',  main: '#ff4757', light: '#ffc8ce', dark: '#8c0f24', rim: '#ff96a0', glyph: 'sun' },
  { id: 1, name: 'Topaz', main: '#ffb627', light: '#fff2b0', dark: '#965200', rim: '#ffda78', glyph: 'star' },
  { id: 2, name: 'Jade',  main: '#1fd988', light: '#b8ffe0', dark: '#086b44', rim: '#74f5bc', glyph: 'leaf' },
  { id: 3, name: 'Azure', main: '#29b2ff', light: '#c4ecff', dark: '#0a4e96', rim: '#82d4ff', glyph: 'wave' },
  { id: 4, name: 'Iris',  main: '#b064ff', light: '#e8d1ff', dark: '#521a94', rim: '#d0a3ff', glyph: 'hex' },
  { id: 5, name: 'Opal',  main: '#ff66cf', light: '#ffd4f2', dark: '#8c126a', rim: '#ffa3e2', glyph: 'petal' },
];

// Board node kinds.
export const CELL_NORMAL = 'normal';
export const CELL_FROST = 'frost';
export const CELL_STONE = 'stone';
export const CELL_VOLATILE = 'volatile';
export const CELL_CROWN = 'crown';
export const CELL_PRISM = 'prism';
export const CELL_BOSS = 'boss'; // Armored boss weak-point seal (must be blasted, lasered, or neighbor-popped)

// Tactical special orbs (keys 1-4) with explicit risk-reward trade-offs.
export const SPECIALS = {
  bomb: {
    id: 'bomb',
    key: '1',
    name: 'Solar Bomb',
    short: 'BOMB',
    cost: 35,
    color: '#e85d1a',
    glow: '#ffd085',
    blastRadius: CELL_DX * 2.25,
    reward: 'Blasts Stone, Frost & Seals',
    risk: 'No chain bonus on blast',
  },
  laser: {
    id: 'laser',
    key: '2',
    name: 'Helios Laser',
    short: 'LASER',
    cost: 45,
    color: '#0e9ab8',
    glow: '#b8fbff',
    maxHits: 6,
    reward: 'Pierces 6 orbs + 1 bounce',
    risk: 'High cost if angled wide',
  },
  prism: {
    id: 'prism',
    key: '3',
    name: 'Prism Orb',
    short: 'PRISM',
    cost: 40,
    color: '#d49a12',
    glow: '#ffffff',
    reward: 'Pops all touching colors',
    risk: 'Weak vs Stone & Frost',
  },
  cryo: {
    id: 'cryo',
    key: '4',
    name: 'Cryo Lock',
    short: 'CRYO',
    cost: 30,
    color: '#2c8fc9',
    glow: '#d8f6ff',
    reward: 'Freezes press + 3-bounce sight',
    risk: '0 burst pts — delays offense',
  },
};

export const SPECIAL_ORDER = ['bomb', 'laser', 'prism', 'cryo'];

export const SCORE = {
  popBase: 60,
  dropBase: 95,
  bankBonusPerBounce: 0.75,
  crownBonus: 500,
  volatileBonus: 180,
  bossSealBonus: 1200,
  bossClearBonus: 2500,
  stageClearBase: 1100,
  unusedPressShotBonus: 110,
  overdriveMultiplier: 2,
};

export const CHARGE = {
  perPop: 5.5,
  perDrop: 4.5,
  perBank: 9,
  perCrown: 40,
  perVolatile: 14,
  perBossSeal: 28,
  overdrivePerPop: 4.2,
  overdrivePerDrop: 3.4,
  overdrivePerBank: 12,
};

// Warm alabaster parchment & sapphire stained-glass theme tokens.
export const THEME = {
  ivoryTop: '#f6eedc',
  ivoryBot: '#e5d5b4',
  ink: '#24180d',
  inkMuted: '#634d34',
  brass: '#b8832e',
  brassBright: '#e8bf68',
  brassDark: '#6e4918',
  chamberTop: '#102840',
  chamberMid: '#183a58',
  chamberBot: '#292c38',
  good: '#0f7c54',
  risk: '#ad3529',
  accent: '#15729e',
};
