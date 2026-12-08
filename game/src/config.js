// Senja Strikers — tuning numbers and pitch layout.
// Everything the rest of the game needs to agree on lives here.

export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 720,

  // The painted pitch sits below the scoreboard strip.
  pitch: { x: 70, y: 100, w: 1140, h: 540 },
  goalMouth: 150, // height of the goal opening, in pixels
  goalDepth: 26, // how far the net sticks out behind the line
  crossbarHeight: 42, // a shot must stay below this to count as a goal

  matchLengthSeconds: 120, // two minutes on the clock

  teams: [
    {
      name: 'Senja FC',
      short: 'SENJA',
      shirt: '#ff8c1a',
      shirtDark: '#d96f00',
      shorts: '#20242e',
      trim: '#fff3e0',
      attackDir: 1, // attacks the right-hand goal
      // Squad names by formation slot: GK, DF, DF, MF, FW.
      names: ['Bara', 'Raka', 'Dimas', 'Arka', 'Galang'],
    },
    {
      name: 'Rimba FC',
      short: 'RIMBA',
      shirt: '#17b978',
      shirtDark: '#0d8a55',
      shorts: '#f4f7f5',
      trim: '#083b28',
      attackDir: -1, // attacks the left-hand goal
      names: ['Jati', 'Bayu', 'Reno', 'Seno', 'Kala'],
    },
  ],

  // Difficulty, picked with 1 / 2 / 3 at any time. It scales how fast
  // Rimba run, how many of them press the carrier at once, and how
  // often their carrier looks for a pass instead of dribbling into us.
  difficulties: [
    { name: 'Santai', aiSpeedFactor: 0.88, pressers: 1, passChance: 0.006 },
    { name: 'Normal', aiSpeedFactor: 1, pressers: 2, passChance: 0.012 },
    { name: 'Sengit', aiSpeedFactor: 1.12, pressers: 3, passChance: 0.02 },
  ],
  defaultDifficulty: 1, // Normal

  // Movement, in pixels per second.
  playerWalkSpeed: 235,
  playerSprintSpeed: 318,
  aiSpeed: 224,
  goalkeeperSpeed: 262,
  playerRadius: 16,
  controlRadius: 30, // how close the ball must be to be controlled
  dribbleGap: 20, // ball sits this far ahead of its carrier
  tackleRadius: 22,
  tackleCooldown: 0.9,

  // Ball physics.
  ballRadius: 9,
  ballFriction: 1.55, // ground roll damping, per second
  airDrag: 0.35,
  gravity: 1500, // pulls a lifted ball back to the grass
  wallBounce: 0.55, // goal frame / pitch edge bounce factor
  maxBallSpeed: 980,

  // Kicking.
  passSpeed: 430,
  passLead: 0.35, // lead a moving receiver by this many seconds
  shootSpeed: 640,
  shootSpeedMax: 820,
  shotLift: 300, // upward velocity of a full-power shot
  shootRange: 330, // AI starts thinking about shooting inside this
  shotChargeTime: 0.45,

  // Through-ball (E): played into the space ahead of the best runner,
  // faster and with more lead than a normal pass, so it can split a
  // defence — but a loose one is easy for a keeper to claim.
  throughSpeed: 540,
  throughLead: 0.85, // seconds of runner movement to aim ahead of

  // Slide tackle (F): a lunge that wins the ball from further out
  // than a standing tackle, at the cost of a long recovery if it
  // misses and a breather on the grass either way.
  slideRange: 64,
  slideCooldown: 2.4,
  slideRecover: 0.7, // seconds the tackler is slowed after lunging
  slideSlowFactor: 0.35,

  // Stamina: 0..100. Sprinting drains, easing off recovers.
  staminaMax: 100,
  staminaDrain: 24,
  staminaRecover: 13,
  staminaMinSpeed: 0.72, // speed factor when fully gassed

  // Set pieces and stoppages.
  kickoffPause: 1.4,
  goalCelebration: 3.2,
  deadBallPause: 1.1,

  // Crowd.
  crowdCount: 260,

  // Colours used by the renderer.
  colors: {
    page: '#0a2e1a',
    pitchLight: '#2f9e4f',
    pitchDark: '#2a8f47',
    line: 'rgba(255,255,255,0.85)',
    board: '#0d1f14',
    boardText: '#ffffff',
    accent: '#ffb347',
  },
};

// Formation spots, as fractions of the pitch (0..1 across, 0..1 down),
// given for a team attacking to the right. The other team mirrors them.
export const FORMATION = [
  { role: 'GK', num: 1, fx: 0.03, fy: 0.5 },
  { role: 'DF', num: 2, fx: 0.24, fy: 0.22 },
  { role: 'DF', num: 3, fx: 0.24, fy: 0.78 },
  { role: 'MF', num: 4, fx: 0.5, fy: 0.38 },
  { role: 'FW', num: 5, fx: 0.68, fy: 0.58 },
];

// Where each player stands at kickoff, in pitch pixels.
export function formationSpot(teamIndex, slot) {
  const spot = FORMATION[slot];
  const pitch = CONFIG.pitch;
  const dir = CONFIG.teams[teamIndex].attackDir;
  const fx = dir === 1 ? spot.fx : 1 - spot.fx;
  return {
    x: pitch.x + fx * pitch.w,
    y: pitch.y + spot.fy * pitch.h,
  };
}

export function goalCenterX(teamIndex) {
  // The goal a team defends: team 0 defends the left goal.
  return teamIndex === 0
    ? CONFIG.pitch.x
    : CONFIG.pitch.x + CONFIG.pitch.w;
}

export function attackGoalCenterX(teamIndex) {
  return teamIndex === 0
    ? CONFIG.pitch.x + CONFIG.pitch.w
    : CONFIG.pitch.x;
}

export function goalMouthRange() {
  const cy = CONFIG.pitch.y + CONFIG.pitch.h / 2;
  const half = CONFIG.goalMouth / 2;
  return { top: cy - half, bottom: cy + half, cy };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}
