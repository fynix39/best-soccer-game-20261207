// config.js — every tunable number and all team and tournament data for Piala RT 07.
// One job: hold the constants. Nothing here draws, moves, or decides anything.

export const VIEW = { w: 1280, h: 720 };

// The pitch sits between the top crowd band and the bottom crowd band.
export const PITCH = { x: 40, y: 96, w: 1200, h: 528 };
export const GOAL_MOUTH = 150; // goal mouth height in px
export const GOAL_DEPTH = 26; // net depth drawn outside the pitch

// One real half lasts HALF_SECONDS seconds and shows as 45 match minutes.
export const HALF_SECONDS = 90;
export const MATCH_MINUTES_PER_HALF = 45;

// Player physics (px, seconds).
export const PLAYER = {
  radius: 16,
  accel: 1500,
  maxSpeed: 235,
  sprintSpeed: 305,
  dribbleSpeed: 205,
  staminaMax: 100,
  sprintDrain: 26, // per second of sprinting
  staminaRecover: 11, // per second while not sprinting
  tiredAt: 22, // below this the player is gassed: slower, weaker shots
  tackleCooldown: 0.9,
  tackleRange: 26,
};

// Ball physics.
export const BALL = {
  radius: 10,
  friction: 0.62, // velocity *= friction^dt while rolling (per second basis)
  stopSpeed: 6,
  maxShotSpeed: 880,
  passSpeed: 520,
  loftGravity: 1500, // px/s^2 pulling the lofted ball (z) back down
};

// Formation anchors, as fractions of the pitch, attacking to the right.
// Roles: GK, DF, DF, MF, FW — a 5v5 village side.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.3, y: 0.26 },
  { role: 'DF', x: 0.3, y: 0.74 },
  { role: 'MF', x: 0.55, y: 0.5 },
  { role: 'FW', x: 0.78, y: 0.5 },
];

// Our side: RT 07, the home village team, orange kits.
export const HOME_TEAM = {
  id: 'rt07',
  name: 'RT 07',
  fullName: 'RT 07 Sebelas',
  shirt: '#ff7a1a',
  shirtDark: '#d95f06',
  shorts: '#ffffff',
  socks: '#ff7a1a',
  skin: ['#8d5524', '#c68642', '#e0ac69', '#6b4423', '#a0663a'],
  names: ['Budi', 'Agus', 'Slamet', 'Joko', 'Bambang'],
  numbers: [1, 4, 3, 8, 9],
};

// The three tournament opponents, each with a distinct style.
// Difficulty rises round by round: slower and shyer first, faster and bolder last.
export const OPPONENTS = [
  {
    id: 'rw03',
    name: 'RW 03 FC',
    fullName: 'RW 03 FC',
    shirt: '#2563eb',
    shirtDark: '#1a46a8',
    shorts: '#ffffff',
    socks: '#2563eb',
    skin: ['#8d5524', '#c68642', '#e0ac69', '#6b4423', '#a0663a'],
    names: ['Dedi', 'Rian', 'Fajar', 'Ilham', 'Tono'],
    numbers: [1, 2, 5, 7, 10],
    style: 'Park the bus — five men behind the ball, waiting for one counter.',
    speed: 0.88,
    aggression: 0.5,
    pressRadius: 150,
    shootRange: 230,
    passiveness: 0.45, // chance an AI carrier passes instead of dribbling
    keeperReach: 0.95,
  },
  {
    id: 'melati',
    name: 'Gang Melati',
    fullName: 'Gang Melati FC',
    shirt: '#16a34a',
    shirtDark: '#0f7a37',
    shorts: '#111827',
    socks: '#16a34a',
    skin: ['#8d5524', '#c68642', '#e0ac69', '#6b4423', '#a0663a'],
    names: ['Eko', 'Wawan', 'Yudi', 'Andi', 'Rizky'],
    numbers: [1, 3, 6, 8, 11],
    style: 'Balanced — presses in pairs and works the wings.',
    speed: 1.0,
    aggression: 0.7,
    pressRadius: 210,
    shootRange: 290,
    passiveness: 0.35,
    keeperReach: 1.0,
  },
  {
    id: 'rt05',
    name: 'RT 05 United',
    fullName: 'RT 05 United',
    shirt: '#dc2626',
    shirtDark: '#991b1b',
    shorts: '#111827',
    socks: '#dc2626',
    skin: ['#8d5524', '#c68642', '#e0ac69', '#6b4423', '#a0663a'],
    names: ['Gilang', 'Putra', 'Bagas', 'Dimas', 'Reza'],
    numbers: [1, 2, 4, 9, 10],
    style: 'All-out attack — high press, quick shots, no fear.',
    speed: 1.09,
    aggression: 0.88,
    pressRadius: 280,
    shootRange: 330,
    passiveness: 0.22,
    keeperReach: 1.08,
  },
];

export const ROUNDS = [
  { label: 'QUARTER-FINAL', short: 'QF', prize: 'Semifinal ticket' },
  { label: 'SEMI-FINAL', short: 'SF', prize: 'Final ticket' },
  { label: 'THE FINAL', short: 'F', prize: 'Piala RT 07' },
];

export const PENALTY_KICKS = 5;

// Crowd bands above and below the pitch.
export const CROWD = {
  topBand: { y: 58, h: 36 },
  bottomBand: { y: 628, h: 66 },
};
