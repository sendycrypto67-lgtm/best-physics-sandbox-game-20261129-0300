// SPANSMITH configuration: every tunable number of the game in one place.
// The world is a 1280x800 stage. Two cliffs face each other across a chasm;
// the player builds a bridge from beams and cables, then drives a cart across.
export const WORLD = {
  width: 1280,
  height: 800,
  deckY: 580,
  gravity: 0.42,
  stepDt: 1 / 60,
  constraintIterations: 5,
  maxBeamLength: 150,
  maxCableLength: 230,
  nodeSnapRadius: 26,
  boltSnapRadius: 30,
  killY: 940,
};

// Materials: what a beam is made of decides its cost, its reach and how much
// strain it can take before it snaps. Wood is cheap and bendy, steel is dear
// and stiff, cable only pulls and never pushes.
export const MATERIALS = {
  wood: {
    label: 'Wood beam',
    cost: 40,
    breakStrain: 0.05,
    stiffness: 1.0,
    width: 7,
    color: '#b07a3f',
    dark: '#7d5426',
    light: '#d9a55f',
  },
  steel: {
    label: 'Steel beam',
    cost: 90,
    breakStrain: 0.085,
    stiffness: 1.0,
    width: 6,
    color: '#5f7d95',
    dark: '#3c5568',
    light: '#8fb0c7',
  },
  cable: {
    label: 'Cable',
    cost: 15,
    breakStrain: 0.04,
    stiffness: 1.0,
    width: 2.5,
    color: '#e8e3d2',
    dark: '#9a937e',
    light: '#fffbe8',
  },
};

export const NODE_COST = 10;
export const BALL_COST = 25;
export const CRATE_COST = 30;

// Tools in the build toolbar, in the order the player sees them.
export const TOOLS = [
  { id: 'wood', key: '1', label: 'Wood', kind: 'beam', material: 'wood' },
  { id: 'steel', key: '2', label: 'Steel', kind: 'beam', material: 'steel' },
  { id: 'cable', key: '3', label: 'Cable', kind: 'beam', material: 'cable' },
  { id: 'erase', key: '4', label: 'Erase', kind: 'erase' },
  { id: 'ball', key: '5', label: 'Ball', kind: 'prop', prop: 'ball' },
  { id: 'crate', key: '6', label: 'Crate', kind: 'prop', prop: 'crate' },
  { id: 'wrecker', key: '7', label: 'Wrecker', kind: 'prop', prop: 'wrecker' },
];

// Six crossings. Each one widens the chasm, raises the budget a little and
// loads a heavier cart, so a truss that held yesterday sags today.
export const LEVELS = [
  { gap: 240, budget: 520, cartLoad: 1.0, name: 'First Span' },
  { gap: 300, budget: 680, cartLoad: 1.1, name: 'Mill Creek' },
  { gap: 360, budget: 860, cartLoad: 1.25, name: 'Gull Gorge' },
  { gap: 420, budget: 1040, cartLoad: 1.4, name: 'Widow Gap' },
  { gap: 480, budget: 1240, cartLoad: 1.55, name: 'Thunder Cut' },
  { gap: 540, budget: 1480, cartLoad: 1.7, name: 'The Long Span' },
];

export const SANDBOX_BUDGET = 99999;

// Scoring: crossing pays the level bonus plus twice the budget left over,
// plus a streak bonus for crossings in a row without a collapse.
export const SCORE = {
  levelBonus: 250,
  budgetMultiplier: 2,
  streakBonus: 100,
  propBonus: 5,
};

// Palette: one dusk sky, one warm accent. Everything in the game is drawn
// from these colours so the scene reads as one built place, not a parts bin.
export const COLORS = {
  skyTop: '#2b3a67',
  skyMid: '#7a5a7e',
  skyLow: '#e08a5a',
  sun: '#ffd9a0',
  hillFar: '#4a4a72',
  hillNear: '#3a3a5e',
  cliffTop: '#6f9e57',
  cliffGrass: '#7fb069',
  cliffRock: '#8a6a4f',
  cliffDark: '#5d4632',
  water: '#3d6f8e',
  waterLight: '#6fa8c9',
  hud: '#1d2438',
  hudEdge: '#39415e',
  accent: '#ffb347',
  accentDark: '#e08a2e',
  danger: '#ff5a4e',
  ok: '#7ee787',
};
