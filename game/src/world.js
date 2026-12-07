// Senja Strikers — the match state and its rules. One job: what happens on the pitch.
// Players, ball physics, goals, throw-ins, goal kicks, kickoffs, stamina and the clock.
// No drawing here, no input here: render.js draws this, input.js steers it.
import { BALL, FORMATION, GOAL, MATCH_SECONDS, PITCH, PLAYER, TEAMS } from './config.js';
import { clamp, dist, makeRng, range } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_GOAL_HOME = 1;
export const EVENT_GOAL_AWAY = 2;
export const EVENT_OVER = 4;
export const EVENT_KICK = 8;

export function makePlayer(team, index, x, y) {
  return {
    team,
    index,
    role: FORMATION[index].role,
    homeX: x,
    homeY: y,
    x,
    y,
    vx: 0,
    vy: 0,
    face: team === 'home' ? 0 : Math.PI,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    hasBall: false,
    kickCooldown: 0,
    dive: 0,
    pressTime: 0,
  };
}

export function createWorld(seed = 7) {
  const rng = makeRng(seed);
  const world = {
    rng,
    seed,
    time: 0,
    clock: MATCH_SECONDS,
    scoreHome: 0,
    scoreAway: 0,
    phase: 'title', // title | play | goal | over
    phaseTime: 0,
    lastScorer: null,
    kickoffTeam: 'home',
    crowdExcite: 0.15,
    goalFlash: 0,
    players: [],
    ball: { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 'home' },
    events: EVENT_NONE,
  };
  resetPositions(world, 'home');
  return world;
}

export function pitchPoint(fx, fy) {
  return { x: PITCH.x + fx * PITCH.width, y: PITCH.y + fy * PITCH.height };
}

function teamPlayers(world, team) {
  return world.players.filter((p) => p.team === team);
}

export function resetPositions(world, kickoffTeam) {
  world.players = [];
  for (const team of ['home', 'away']) {
    const dir = team === 'home' ? 1 : -1;
    FORMATION.forEach((slot, index) => {
      const fx = dir === 1 ? slot.x : 1 - slot.x;
      const at = pitchPoint(fx, slot.y);
      world.players.push(makePlayer(team, index, at.x, at.y));
    });
  }
  // Two midfielders stand by the centre spot for the kickoff.
  const kickers = teamPlayers(world, kickoffTeam).filter((p) => p.role === 'midfield');
  const cx = PITCH.x + PITCH.width / 2;
  const cy = PITCH.y + PITCH.height / 2;
  if (kickers[0]) { kickers[0].x = cx - 26; kickers[0].y = cy - 8; }
  if (kickers[1]) { kickers[1].x = cx - 26; kickers[1].y = cy + 26; }
  const other = teamPlayers(world, kickoffTeam === 'home' ? 'away' : 'home')
    .filter((p) => p.role === 'midfield');
  if (other[0]) { other[0].x = cx + 90; other[0].y = cy - 60; }
  if (other[1]) { other[1].x = cx + 90; other[1].y = cy + 60; }
  world.ball.x = cx;
  world.ball.y = cy;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.vz = 0;
  world.ball.owner = null;
  world.ball.lastTouch = kickoffTeam;
  world.kickoffTeam = kickoffTeam;
}

export function startMatch(world) {
  world.phase = 'play';
  world.phaseTime = 0;
  world.time = 0;
  world.clock = MATCH_SECONDS;
  world.scoreHome = 0;
  world.scoreAway = 0;
  world.lastScorer = null;
  world.crowdExcite = 0.25;
  resetPositions(world, 'home');
}

function goalMouthY() {
  const cy = PITCH.y + PITCH.height / 2;
  return { top: cy - GOAL.mouth / 2, bottom: cy + GOAL.mouth / 2 };
}

function onGoalLine(ball) {
  const { top, bottom } = goalMouthY();
  return ball.y > top && ball.y < bottom;
}

function celebrateGoal(world, team) {
  if (team === 'home') world.scoreHome += 1;
  else world.scoreAway += 1;
  world.lastScorer = team;
  world.phase = 'goal';
  world.phaseTime = 0;
  world.crowdExcite = 1;
  world.goalFlash = 1;
  world.ball.vx = 0;
  world.ball.vy = 0;
  return team === 'home' ? EVENT_GOAL_HOME : EVENT_GOAL_AWAY;
}

function restartAfterGoal(world) {
  const conceded = world.lastScorer === 'home' ? 'away' : 'home';
  resetPositions(world, conceded);
  world.phase = 'play';
  world.phaseTime = 0;
}

function throwIn(world, team) {
  const ball = world.ball;
  ball.x = clamp(ball.x, PITCH.x + 30, PITCH.x + PITCH.width - 30);
  ball.y = ball.y < PITCH.y + PITCH.height / 2 ? PITCH.y + 14 : PITCH.y + PITCH.height - 14;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.lastTouch = team;
  // Nearest taker of the throwing team steps to the ball.
  const taker = nearestPlayer(world, team, ball.x, ball.y, 'outfield');
  if (taker) { taker.x = ball.x; taker.y = ball.y + (ball.y < PITCH.y + PITCH.height / 2 ? 26 : -26); }
}

function goalKick(world, defendingTeam) {
  const keeper = teamPlayers(world, defendingTeam).find((p) => p.role === 'keeper');
  const cy = PITCH.y + PITCH.height / 2;
  const boxX = defendingTeam === 'home'
    ? PITCH.x + 70
    : PITCH.x + PITCH.width - 70;
  world.ball.x = boxX;
  world.ball.y = cy + range(world.rng, -40, 40);
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.vz = 0;
  world.ball.owner = null;
  world.ball.lastTouch = defendingTeam;
  if (keeper) { keeper.x = boxX; keeper.y = world.ball.y; }
}

export function nearestPlayer(world, team, x, y, only = 'any') {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== team) continue;
    if (only === 'outfield' && p.role === 'keeper') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function movePlayer(world, player, dx, dy, dt, sprint) {
  const wantSprint = sprint && player.stamina > 1 && (dx !== 0 || dy !== 0);
  let speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.runSpeed;
  if (player.stamina < 25) speed *= PLAYER.lowStaminaSpeed;
  // Dribbling slows you down: the ball at your feet costs pace, which is what
  // lets a pressing defender catch a carrier who dawdles.
  if (player.hasBall) speed *= 0.85;
  if (wantSprint) {
    player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
    player.sprinting = true;
  } else {
    player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
    player.sprinting = false;
  }
  const len = Math.hypot(dx, dy);
  if (len > 0.001) {
    const nx = dx / len;
    const ny = dy / len;
    player.vx += (nx * speed - player.vx) * Math.min(1, PLAYER.accel * dt / speed);
    player.vy += (ny * speed - player.vy) * Math.min(1, PLAYER.accel * dt / speed);
    player.face = Math.atan2(ny, nx);
  } else {
    player.vx *= Math.max(0, 1 - 10 * dt);
    player.vy *= Math.max(0, 1 - 10 * dt);
  }
  player.x = clamp(player.x + player.vx * dt, PITCH.x - GOAL.depth, PITCH.x + PITCH.width + GOAL.depth);
  player.y = clamp(player.y + player.vy * dt, PITCH.y - 24, PITCH.y + PITCH.height + 24);
  // A carrier cannot walk the ball over their own line: the ball stays in play.
  if (player.hasBall) {
    player.x = clamp(player.x, PITCH.x + 4, PITCH.x + PITCH.width - 4);
    player.y = clamp(player.y, PITCH.y + 4, PITCH.y + PITCH.height - 4);
  }
  if (player.kickCooldown > 0) player.kickCooldown -= dt;
  if (player.dive > 0) player.dive -= dt;
}

// The ball sticks to its owner while dribbled; a loose ball rolls with friction.
export function stepBall(world, dt) {
  const ball = world.ball;
  if (ball.owner) {
    const p = ball.owner;
    ball.x = p.x + Math.cos(p.face) * (PLAYER.radius + BALL.radius + 2);
    ball.y = p.y + Math.sin(p.face) * (PLAYER.radius + BALL.radius + 2);
    ball.z = 0;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.exp(-BALL.friction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.hypot(ball.vx, ball.vy) < 8) { ball.vx = 0; ball.vy = 0; }
  // Shot rise: a ball with upward velocity arcs and lands.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }
  // Keep the ball inside the arena walls, except through the goal mouths.
  const { top, bottom } = goalMouthY();
  const inMouth = ball.y > top && ball.y < bottom;
  if (!inMouth) {
    if (ball.x < PITCH.x + BALL.radius) { ball.x = PITCH.x + BALL.radius; ball.vx = Math.abs(ball.vx) * 0.55; }
    if (ball.x > PITCH.x + PITCH.width - BALL.radius) { ball.x = PITCH.x + PITCH.width - BALL.radius; ball.vx = -Math.abs(ball.vx) * 0.55; }
  }
  if (ball.y < PITCH.y + BALL.radius) { ball.y = PITCH.y + BALL.radius; ball.vy = Math.abs(ball.vy) * 0.55; }
  if (ball.y > PITCH.y + PITCH.height - BALL.radius) { ball.y = PITCH.y + PITCH.height - BALL.radius; ball.vy = -Math.abs(ball.vy) * 0.55; }
}

export function tryTrapBall(world, player) {
  const ball = world.ball;
  if (ball.owner || ball.z > 26) return false;
  if (player.kickCooldown > 0) return false;
  if (dist(player.x, player.y, ball.x, ball.y) > BALL.trapRadius + PLAYER.radius) return false;
  if (Math.hypot(ball.vx, ball.vy) > 640) return false;
  ball.owner = player;
  player.hasBall = true;
  ball.vx = 0;
  ball.vy = 0;
  return true;
}

export function releaseBall(world) {
  const ball = world.ball;
  if (ball.owner) ball.owner.hasBall = false;
  ball.owner = null;
}

export function kickBall(world, player, angle, power, rise = 0) {
  const ball = world.ball;
  releaseBall(world);
  const speed = clamp(power, 0.25, 1) * BALL.shootSpeed;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = rise;
  ball.lastTouch = player.team;
  player.kickCooldown = 0.35;
  return EVENT_KICK;
}

export function passBall(world, player, target) {
  const ball = world.ball;
  const d = dist(player.x, player.y, target.x, target.y);
  const speed = clamp(320 + d * 0.9, 340, BALL.passSpeed + 160);
  const angle = Math.atan2(target.y - player.y, target.x - player.x);
  releaseBall(world);
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = 0;
  ball.lastTouch = player.team;
  player.kickCooldown = 0.3;
  return EVENT_KICK;
}

// One fixed step of the match. Returns an event bitmask for sounds and banners.
export function stepWorld(world, dt, driver) {
  let events = EVENT_NONE;
  if (world.phase === 'goal') {
    world.phaseTime += dt;
    world.goalFlash = Math.max(0, world.goalFlash - dt * 0.45);
    world.crowdExcite = Math.max(0.25, world.crowdExcite - dt * 0.22);
    stepBall(world, dt);
    if (world.phaseTime >= 2.6) restartAfterGoal(world);
    return events;
  }
  if (world.phase !== 'play') return events;

  world.time += dt;
  world.clock = Math.max(0, MATCH_SECONDS - world.time);
  world.crowdExcite = Math.max(0.12, world.crowdExcite - dt * 0.03);

  // Driver moves every player (human input or AI) before physics.
  if (driver) driver(world, dt);

  // Separate overlapping players softly so the pack never stacks.
  const players = world.players;
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }

  // Anyone may trap a loose ball.
  for (const p of players) {
    if (!world.ball.owner) tryTrapBall(world, p);
  }
  // A loose ball rolls; a fast one bounces off whoever it hits (keeper save,
  // blocked shot) instead of passing through them.
  stepBall(world, dt);
  if (!world.ball.owner) {
    const ballSpeed = Math.hypot(world.ball.vx, world.ball.vy);
    if (ballSpeed > 200) {
      for (const p of players) {
        // The kicker's own foot is beside the ball for a step after the kick.
        if (p.kickCooldown > 0) continue;
        const d = dist(p.x, p.y, world.ball.x, world.ball.y);
        // A body in the ball's path stops it, rising ball included: without
        // this a shot that has slowed below trap speed but is still chest-high
        // sails through the keeper untouched.
        if (d < PLAYER.radius + BALL.radius + 2 && ballSpeed > 240 && world.ball.z < 50) {
          const nx = (world.ball.x - p.x) / (d || 1);
          const ny = (world.ball.y - p.y) / (d || 1);
          const dot = world.ball.vx * nx + world.ball.vy * ny;
          if (dot < 0) {
            world.ball.vx = (world.ball.vx - 2 * dot * nx) * 0.55;
            world.ball.vy = (world.ball.vy - 2 * dot * ny) * 0.55;
            world.ball.vz = 90;
            world.ball.lastTouch = p.team;
            world.crowdExcite = Math.min(1, world.crowdExcite + 0.25);
          }
          break;
        }
      }
    }
  }
  // Pressing strips the ball: a defender glued to the carrier for a moment
  // knocks it loose, so standing still with the ball is not an option.
  if (world.ball.owner) {
    const carrier = world.ball.owner;
    const presser = nearestPlayer(world, carrier.team === 'home' ? 'away' : 'home', carrier.x, carrier.y);
    if (presser && dist(presser.x, presser.y, carrier.x, carrier.y) < 34) {
      carrier.pressTime += dt;
      if (carrier.pressTime > 0.3) {
        const angle = Math.atan2(carrier.y - presser.y, carrier.x - presser.x) + range(world.rng, -0.5, 0.5);
        releaseBall(world);
        world.ball.vx = Math.cos(angle) * 280;
        world.ball.vy = Math.sin(angle) * 280;
        world.ball.lastTouch = presser.team;
        carrier.pressTime = 0;
        carrier.kickCooldown = 0.4;
      }
    } else {
      carrier.pressTime = 0;
    }
  }

  // Goals: the ball crosses the line inside the mouth.
  const ball = world.ball;
  if (onGoalLine(ball) && ball.z < 40) {
    if (ball.x < PITCH.x - 4) events |= celebrateGoal(world, 'away');
    else if (ball.x > PITCH.x + PITCH.width + 4) events |= celebrateGoal(world, 'home');
  }
  if (world.phase !== 'play') return events;

  // Out of bounds: throw-in off the sides, goal kick off the ends.
  if (ball.y <= PITCH.y + BALL.radius + 0.5 || ball.y >= PITCH.y + PITCH.height - BALL.radius - 0.5) {
    if (!ball.owner && Math.hypot(ball.vx, ball.vy) < 30) {
      throwIn(world, ball.lastTouch === 'home' ? 'away' : 'home');
    }
  }
  if (ball.x <= PITCH.x - GOAL.depth + 1 || ball.x >= PITCH.x + PITCH.width + GOAL.depth - 1) {
    if (!ball.owner && !onGoalLine(ball)) {
      const defending = ball.x < PITCH.x + PITCH.width / 2 ? 'home' : 'away';
      goalKick(world, defending);
    }
  }

  // Full time.
  if (world.clock <= 0) {
    world.phase = 'over';
    world.phaseTime = 0;
    events |= EVENT_OVER;
  }
  return events;
}

export function teamName(team) {
  return TEAMS[team].name;
}

export function scoreLine(world) {
  return `${world.scoreHome} - ${world.scoreAway}`;
}
