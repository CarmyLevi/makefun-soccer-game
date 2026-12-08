// Senja Strikers — team AI.
// Decides where every non-controlled player runs, when the computer
// passes, when it shoots, and how the keepers read the game.

import {
  CONFIG,
  attackGoalCenterX,
  goalCenterX,
  goalMouthRange,
  clamp,
  distance,
} from './config.js';
import {
  bestPassTarget,
  passBall,
  shootBall,
  nearestPlayer,
  difficultyOf,
} from './world.js';

// Where a player should stand when the ball is dead or their side is
// defending: goal-side of the ball, shifted toward their home spot.
function defensiveSpot(world, p) {
  const b = world.ball;
  const ownGoalX = goalCenterX(p.team);
  const w = p.role === 'DF' ? 0.55 : p.role === 'MF' ? 0.35 : 0.2;
  const x = p.homeX + (b.x - p.homeX) * w * 0.6;
  const y = p.homeY + (b.y - p.homeY) * w;
  // Never let a defender drift past the ball toward the wrong goal.
  const dir = CONFIG.teams[p.team].attackDir;
  const cappedX = dir === 1
    ? Math.min(x, b.x + 60)
    : Math.max(x, b.x - 60);
  return { x: cappedX, y: clamp(y, 130, 610) };
}

function attackingSpot(world, p) {
  const b = world.ball;
  const goalX = attackGoalCenterX(p.team);
  const mouth = goalMouthRange();
  // Spread out: push up the pitch, open a lane away from the ball.
  const push = p.role === 'FW' ? 0.5 : p.role === 'MF' ? 0.35 : 0.15;
  const dir = CONFIG.teams[p.team].attackDir;
  let x = p.homeX + dir * push * 260;
  let y = p.homeY + (mouth.cy - p.homeY) * 0.15;
  // If the ball is on my side of the pitch, drop into space for a pass.
  if ((dir === 1 && b.x < p.homeX) || (dir === -1 && b.x > p.homeX)) {
    x = p.homeX + dir * 60;
    y = p.homeY + (b.y > p.homeY ? -90 : 90);
  }
  return { x: clamp(x, 110, 1170), y: clamp(y, 130, 610) };
}

function updateKeeper(world, p, dt) {
  const b = world.ball;
  const ownGoalX = goalCenterX(p.team);
  const mouth = goalMouthRange();
  const dir = p.team === 0 ? 1 : -1; // keepers stand just off their line
  const lineX = ownGoalX + dir * 26;
  const ballComing =
    b.vx !== 0 &&
    ((p.team === 0 && b.vx < -160) || (p.team === 1 && b.vx > 160));
  const ballThreat =
    distance(b.x, b.y, ownGoalX, mouth.cy) < 430 && b.z < 60;

  if (ballComing && ballThreat) {
    // Dive: cut across to where the ball will cross the line, at a burst.
    const timeToLine = Math.abs((ownGoalX - b.x) / (b.vx || 1));
    const meetY = clamp(
      b.y + b.vy * Math.min(timeToLine, 0.9),
      mouth.top - 30,
      mouth.bottom + 30,
    );
    p.tx = lineX + dir * 14;
    p.ty = meetY;
    p.burst = 1.7;
    return;
  }
  p.burst = 1;
  // A loose ball near my goal is mine to smother: come out and claim it.
  if (!world.carrier && b.z < 30) {
    const distGoal = distance(b.x, b.y, ownGoalX, mouth.cy);
    if (distGoal < 210) {
      p.tx = b.x;
      p.ty = b.y;
      return;
    }
  }
  // Shuffle along the line, tracking the ball's height on the pitch.
  const track = clamp(b.y, mouth.top - 46, mouth.bottom + 46);
  p.tx = lineX;
  p.ty = mouth.cy + (track - mouth.cy) * 0.75;
}

function updateOutfield(world, p, dt) {
  const b = world.ball;
  const carrier = world.carrier;
  const myBall = carrier && carrier.team === p.team;
  const theirBall = carrier && carrier.team !== p.team;

  if (p.role === 'GK') {
    updateKeeper(world, p, dt);
    return;
  }

  if (carrier === p) {
    // I have the ball: drive at goal, pass or shoot when it is on.
    // Big decisions (shoot / pass) are only re-weighed a couple of
    // times a second, so the carrier commits to a run in between.
    const goalX = attackGoalCenterX(p.team);
    const mouth = goalMouthRange();
    const distGoal = distance(p.x, p.y, goalX, mouth.cy);
    const nearestFoe = nearestPlayer(world, p.x, p.y, 1 - p.team);
    const foeDist = nearestFoe
      ? distance(p.x, p.y, nearestFoe.x, nearestFoe.y)
      : 999;

    p.decideTimer -= dt;
    if (p.decideTimer <= 0) {
      p.decideTimer = 0.45;
      // Shoot when close with a sight of goal and nobody on top of me.
      // Shots are not laser-guided: aim wanders more from distance,
      // so some go wide or clang off the frame.
      if (distGoal < 300 && foeDist > 46) {
        const aimError = (Math.random() - 0.5) * (70 + distGoal * 0.4);
        const aimY = clamp(
          mouth.cy + (p.y > mouth.cy ? -34 : 34) + aimError,
          mouth.top - 26,
          mouth.bottom + 26,
        );
        const power = clamp(0.8 - distGoal / 900, 0.4, 0.75);
        if (shootBall(world, p, goalX, aimY, power)) return;
      }
      // Pass if a marker is tight and a mate is in a better lane.
      if (foeDist < 52 && Math.random() < 0.6) {
        const mate = bestPassTarget(world, p);
        if (mate && passBall(world, p, mate)) return;
      }
    }
    // Otherwise carry the ball toward goal, slightly off the centre
    // so the run bends around the nearest defender.
    const dodge = nearestFoe && foeDist < 130
      ? (p.y <= nearestFoe.y ? -70 : 70)
      : 0;
    p.tx = goalX;
    p.ty = clamp(mouth.cy + dodge, 140, 600);
    return;
  }

  if (myBall) {
    // A mate has it: make a run, open a lane.
    const spot = attackingSpot(world, p);
    p.tx = spot.x;
    p.ty = spot.y;
    return;
  }

  if (theirBall) {
    // Press: the closest outfielders hunt the carrier — one on
    // Santai, two on Normal, three on Sengit when Rimba are the
    // pressing side — and the rest drop goal-side to protect the
    // middle. Senja's own press stays at two whatever the level.
    const pressCount = p.team === 1 ? difficultyOf(world).pressers : 2;
    const pressers = world.players
      .filter((q) => q.team === p.team && q.role !== 'GK')
      .sort(
        (a, b) =>
          distance(a.x, a.y, carrier.x, carrier.y) -
          distance(b.x, b.y, carrier.x, carrier.y),
      )
      .slice(0, pressCount);
    if (pressers.includes(p)) {
      // Meet the carrier a step ahead of where he is running.
      p.tx = carrier.x + carrier.vx * 0.25;
      p.ty = carrier.y + carrier.vy * 0.25;
    } else {
      const spot = defensiveSpot(world, p);
      p.tx = spot.x;
      p.ty = spot.y;
    }
    return;
  }

  // Loose ball: the closest player from each side chases it.
  const closestMine = nearestPlayer(world, b.x, b.y, p.team, true);
  if (closestMine === p) {
    p.tx = b.x + b.vx * 0.2;
    p.ty = b.y + b.vy * 0.2;
  } else {
    const spot = defensiveSpot(world, p);
    p.tx = spot.x;
    p.ty = spot.y;
  }
}

// Called once per frame from the game loop. The controlled player is
// skipped: the human (or the staged scene) drives that one.
export function updateAI(world, dt) {
  for (const p of world.players) {
    if (p.controlled) continue;
    updateOutfield(world, p, dt);
  }
}

// A Rimba carrier under no pressure still looks for a pass now and then,
// so the computer side builds moves instead of only dribbling.
export function maybeComputerPass(world) {
  const carrier = world.carrier;
  if (!carrier || carrier.team !== 1 || carrier.controlled) return;
  if (Math.random() < difficultyOf(world).passChance) {
    const mate = bestPassTarget(world, carrier);
    if (mate) passBall(world, carrier, mate);
  }
}
