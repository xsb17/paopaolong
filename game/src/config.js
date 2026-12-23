// Core layout, palette, physics, special-orb, and scoring constants for HELIOS 9000.

export const GAME_TITLE = 'HELIOS 9000';
export const GAME_SUBTITLE = 'SOLAR OBSERVATORY ARCADE';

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

export const SHOT_SPEED = 1260;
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

export const STORAGE_KEY_BEST = 'helios_9000_best_score_v1';

// Color orb kinds: high saturation glass jewels with distinct inner emblems.
export const ORB_COLORS = [
  { id: 0, name: 'Ruby',    main: '#ff495c', light: '#ffc2c8', dark: '#8d1127', rim: '#ff8e98', glyph: 'sun' },
  { id: 1, name: 'Topaz',   main: '#ffb82e', light: '#fff0ad', dark: '#945100', rim: '#ffd978', glyph: 'star' },
  { id: 2, name: 'Jade',    main: '#24df90', light: '#baffdf', dark: '#096944', rim: '#78f5be', glyph: 'leaf' },
  { id: 3, name: 'Azure',   main: '#2db5ff', light: '#c4ecff', dark: '#0a4f96', rim: '#82d4ff', glyph: 'wave' },
  { id: 4, name: 'Iris',    main: '#b66bff', light: '#e8d1ff', dark: '#541b96', rim: '#d2a6ff', glyph: 'hex' },
  { id: 5, name: 'Opal',    main: '#ff6cd4', light: '#ffd4f3', dark: '#8e146e', rim: '#ffa6e6', glyph: 'petal' },
];

// Non-color board hazard / bounty node types.
export const CELL_NORMAL = 'normal';
export const CELL_FROST = 'frost';       // 2-hit ice shell; pops after cracking
export const CELL_STONE = 'stone';       // unmatchable anchor; drop or blast to clear
export const CELL_VOLATILE = 'volatile'; // adjacent pop triggers 2-hex chain blast; direct hit heats & risks scorch
export const CELL_CROWN = 'crown';       // high-value bounty target (+500 & +40 charge)
export const CELL_PRISM = 'prism';       // hit converts neighbors to active shot color

// Tactical player special orbs (keybinds 1-4) with explicit risk-reward trade-offs.
export const SPECIALS = {
  bomb: {
    id: 'bomb',
    key: '1',
    name: 'Solar Bomb',
    short: 'BOMB',
    cost: 35,
    color: '#ff6b2b',
    glow: '#ffd085',
    blastRadius: CELL_DX * 2.25,
    reward: 'Blasts Stone & Frost',
    risk: 'No chain bonus on blast',
  },
  laser: {
    id: 'laser',
    key: '2',
    name: 'Helios Laser',
    short: 'LASER',
    cost: 45,
    color: '#4cf0ff',
    glow: '#c9fcff',
    maxHits: 6,
    reward: 'Slices up to 6 + 1 bounce',
    risk: 'High cost if angled wide',
  },
  prism: {
    id: 'prism',
    key: '3',
    name: 'Prism Orb',
    short: 'PRISM',
    cost: 40,
    color: '#ffe07d',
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
    color: '#73d8ff',
    glow: '#d8f6ff',
    reward: 'Freezes press + 3-bounce aim',
    risk: '0 burst pts — delays offense',
  },
};

export const SPECIAL_ORDER = ['bomb', 'laser', 'prism', 'cryo'];

export const SCORE = {
  popBase: 60,
  dropBase: 90,
  bankBonusPerBounce: 0.75, // +75% per wall bounce (up to +150% double bank)
  crownBonus: 500,
  volatileBonus: 180,
  stageClearBase: 1200,
  unusedPressShotBonus: 120,
  overdriveMultiplier: 2,
};

export const CHARGE = {
  perPop: 5.5,
  perDrop: 4.5,
  perBank: 9,
  perCrown: 40,
  perVolatile: 14,
  overdrivePerPop: 4.2,
  overdrivePerDrop: 3.4,
  overdrivePerBank: 12,
};
