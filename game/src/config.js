// Senja Strikers — tuning and layout. One job: every number the game plays by.
// The pitch is 1100 x 560 inside a 1280 x 720 canvas, stands around it, HUD on top.
export const CANVAS = { width: 1280, height: 720 };
export const PITCH = { x: 90, y: 84, width: 1100, height: 560 };
export const GOAL = { mouth: 150, depth: 26 };
export const MATCH_SECONDS = 120;
export const PLAYER = {
  radius: 13,
  runSpeed: 255,
  sprintSpeed: 345,
  accel: 2400,
  staminaMax: 100,
  staminaDrain: 34,
  staminaRegen: 22,
  lowStaminaSpeed: 0.82,
};
export const BALL = {
  radius: 8,
  friction: 1.15,
  maxSpeed: 950,
  passSpeed: 560,
  shootSpeed: 950,
  trapRadius: 20,
};
export const TEAMS = {
  home: { name: 'SENJA FC', short: 'SEN', color: '#f97316', dark: '#c2410c', trim: '#fff7ed', keeper: '#fde68a' },
  away: { name: 'RIMBA FC', short: 'RIM', color: '#22c55e', dark: '#15803d', trim: '#f0fdf4', keeper: '#fde047' },
};
// Formation anchors, as fractions of the pitch (x from own goal, y across).
// 5-a-side: 1 keeper + 4 outfield. Home attacks right, away attacks left.
export const FORMATION = [
  { x: 0.04, y: 0.50, role: 'keeper' },
  { x: 0.24, y: 0.22, role: 'defender' },
  { x: 0.24, y: 0.78, role: 'defender' },
  { x: 0.48, y: 0.35, role: 'midfield' },
  { x: 0.48, y: 0.65, role: 'midfield' },
];
export const CROWD = { rows: 3, gap: 16, jitter: 5 };
export const STEP = 1 / 60;
