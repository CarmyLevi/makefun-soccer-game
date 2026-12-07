// Senja Strikers — the brains. One job: decide where every non-human player runs
// and when the AI passes, dribbles and shoots. The human steers one player;
// the AI steers the other nine plus the goalkeepers.
import { BALL, GOAL, PITCH, PLAYER } from './config.js';
import { angleTo, clamp, dist, lerp, range } from './random.js';
import { kickBall, movePlayer, nearestPlayer, passBall, pitchPoint } from './world.js';

function attackGoalX(team) {
  return team === 'home' ? PITCH.x + PITCH.width : PITCH.x;
}

function ownGoalX(team) {
  return team === 'home' ? PITCH.x : PITCH.x + PITCH.width;
}

function anchorOf(world, player) {
  const ball = world.ball;
  // Formation anchors slide toward the ball so the team keeps its shape up the pitch.
  const shift = (ball.x - (PITCH.x + PITCH.width / 2)) / PITCH.width * 0.28;
  const ax = clamp(player.homeX + shift * PITCH.width * 0.4, PITCH.x + 20, PITCH.x + PITCH.width - 20);
  const ay = lerp(player.homeY, ball.y, 0.22);
  return { x: ax, y: ay };
}

function steerToward(world, player, tx, ty, dt, sprint) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) { movePlayer(world, player, 0, 0, dt, false); return; }
  movePlayer(world, player, dx / d, dy / d, dt, sprint && d > 90);
}

function bestPassTarget(world, passer) {
  const mates = world.players.filter((p) => p.team === passer.team && p !== passer && p.role !== 'keeper');
  let best = null;
  let bestScore = -Infinity;
  const goalX = attackGoalX(passer.team);
  for (const mate of mates) {
    const ahead = (mate.x - passer.x) * (passer.team === 'home' ? 1 : -1);
    const d = dist(passer.x, passer.y, mate.x, mate.y);
    if (d < 40 || d > 560) continue;
    // Prefer a mate up the pitch with space around them.
    let space = 0;
    for (const opp of world.players) {
      if (opp.team !== passer.team) space += dist(mate.x, mate.y, opp.x, opp.y) < 130 ? -1 : 0;
    }
    const progress = ahead / 500;
    const goalPull = 1 - Math.abs(mate.x - goalX) / PITCH.width;
    const score = progress * 2 + goalPull + space * 0.7 - d / 900;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

function shootAtGoal(world, player) {
  const goalX = attackGoalX(player.team);
  const cy = PITCH.y + PITCH.height / 2;
  const farPost = player.y < cy ? cy + GOAL.mouth / 2 - 14 : cy - GOAL.mouth / 2 + 14;
  const nearPost = player.y < cy ? cy - GOAL.mouth / 2 + 14 : cy + GOAL.mouth / 2 - 14;
  const targetY = Math.abs(player.y - farPost) > Math.abs(player.y - nearPost) ? farPost : nearPost;
  // Aim is not perfect: a rushed shot can miss the mouth altogether.
  const aimedY = clamp(targetY + range(world.rng, -30, 30), PITCH.y + 4, PITCH.y + PITCH.height - 4);
  const angle = angleTo(player.x, player.y, goalX, aimedY);
  const d = dist(player.x, player.y, goalX, aimedY);
  const power = clamp(0.55 + d / 900, 0.55, 1);
  return kickBall(world, player, angle, power, 150);
}

function keeperThink(world, keeper, dt) {
  const ball = world.ball;
  const cy = PITCH.y + PITCH.height / 2;
  const lineX = keeper.team === 'home' ? PITCH.x + 16 : PITCH.x + PITCH.width - 16;
  const goalCx = keeper.team === 'home' ? PITCH.x : PITCH.x + PITCH.width;
  const dBall = dist(ball.x, ball.y, goalCx, cy);
  // Come out and narrow the angle: stand a little of the way from the goal
  // centre toward the ball (never more than 70px off the line), so a close
  // shot at the far post has less mouth to aim at. Far away, stay home.
  const comeOut = Math.min(0.15, 70 / Math.max(1, dBall));
  const tx = clamp(goalCx + (ball.x - goalCx) * comeOut, lineX - 12, lineX + 96);
  const ty = clamp(cy + (ball.y - cy) * comeOut, cy - GOAL.mouth / 2 - 30, cy + GOAL.mouth / 2 + 30);
  // A fast ball coming at the goal: dive at it, faster than a run.
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const comingAtMe = keeper.team === 'home' ? ball.vx < -260 : ball.vx > 260;
  const danger = ballSpeed > 300 && comingAtMe
    && Math.abs(ball.x - lineX) < 240
    && Math.abs(ball.y - cy) < GOAL.mouth / 2 + 90;
  if (danger) {
    keeper.dive = 0.45;
    const fly = Math.abs(ball.x - lineX) / Math.max(1, Math.abs(ball.vx));
    // The keeper reads the shot, not perfectly: a misread step is a goal.
    const diveY = clamp(ball.y + ball.vy * Math.min(fly, 0.6) + range(world.rng, -55, 55), cy - GOAL.mouth / 2 - 34, cy + GOAL.mouth / 2 + 34);
    // Dive to the line itself at the height the ball will cross it: diving
    // toward the come-out spot leaves the ball a lane past the keeper.
    const dx = lineX - keeper.x;
    const dy = diveY - keeper.y;
    const d = Math.hypot(dx, dy);
    if (d > 4) {
      keeper.x += (dx / d) * 380 * dt;
      keeper.y += (dy / d) * 380 * dt;
      keeper.face = Math.atan2(dy, dx);
    }
    keeper.vx = 0;
    keeper.vy = 0;
    if (keeper.kickCooldown > 0) keeper.kickCooldown -= dt;
    if (keeper.dive > 0) keeper.dive -= dt;
    // A keeper who traps a loose ball clears it up the pitch.
    if (ball.owner === keeper) {
      const mates = world.players.filter((p) => p.team === keeper.team && p.role !== 'keeper');
      const target = mates.reduce((a, b) => (Math.abs(a.x - ownGoalX(keeper.team)) > Math.abs(b.x - ownGoalX(keeper.team)) ? a : b));
      passBall(world, keeper, target);
    }
    return;
  }
  steerToward(world, keeper, tx, ty, dt, false);
  // A keeper who traps a loose ball clears it up the pitch.
  if (ball.owner === keeper) {
    const mates = world.players.filter((p) => p.team === keeper.team && p.role !== 'keeper');
    const target = mates.reduce((a, b) => (Math.abs(a.x - ownGoalX(keeper.team)) > Math.abs(b.x - ownGoalX(keeper.team)) ? a : b));
    passBall(world, keeper, target);
  }
}

function outfieldAi(world, player, dt, controlled) {
  const ball = world.ball;
  const team = player.team;
  const hasBall = ball.owner === player;
  const myTeamHasBall = ball.owner && ball.owner.team === team;

  if (hasBall) {
    const goalX = attackGoalX(team);
    const dGoal = dist(player.x, player.y, goalX, PITCH.y + PITCH.height / 2);
    // Shoot in range, pass when pressed, otherwise dribble at the goal.
    const nearestOpp = nearestPlayer(world, team === 'home' ? 'away' : 'home', player.x, player.y);
    const pressed = nearestOpp && dist(player.x, player.y, nearestOpp.x, nearestOpp.y) < 62;
    if (dGoal < 280 && player.kickCooldown <= 0) {
      shootAtGoal(world, player);
      return;
    }
    if (pressed && player.kickCooldown <= 0) {
      const target = bestPassTarget(world, player);
      if (target) { passBall(world, player, target); return; }
    }
    const angle = angleTo(player.x, player.y, goalX, PITCH.y + PITCH.height / 2);
    movePlayer(world, player, Math.cos(angle), Math.sin(angle), dt, dGoal > 420);
    return;
  }

  if (myTeamHasBall) {
    // Support: hold a passing lane, drift up the pitch.
    const anchor = anchorOf(world, player);
    const carrier = ball.owner;
    const spread = player.index % 2 === 0 ? 1 : -1;
    const tx = clamp(anchor.x + (carrier ? (carrier.x - player.x) * 0.12 : 0), PITCH.x + 24, PITCH.x + PITCH.width - 24);
    const ty = clamp(anchor.y + spread * 46, PITCH.y + 30, PITCH.y + PITCH.height - 30);
    steerToward(world, player, tx, ty, dt, false);
    return;
  }

  // Defending: the two closest press the ball, the rest hold shape and mark.
  const pressers = world.players
    .filter((p) => p.team === team && p.role !== 'keeper')
    .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y))
    .slice(0, 2);
  if (pressers.includes(player)) {
    steerToward(world, player, ball.x, ball.y, dt, dist(player.x, player.y, ball.x, ball.y) > 120);
  } else {
    const anchor = anchorOf(world, player);
    steerToward(world, player, anchor.x, anchor.y, dt, false);
  }
}

// Drive every player for one step. `controlled` is the human's player (or null
// for a fully automatic demo): the AI skips them, input.js moves them instead.
export function driveAi(world, dt, controlled) {
  for (const player of world.players) {
    if (player === controlled) continue;
    if (player.role === 'keeper') keeperThink(world, player, dt);
    else outfieldAi(world, player, dt, controlled);
  }
}

export function autoControlled(world) {
  // Whoever is closest to the ball on the home team, outfield only.
  return nearestPlayer(world, 'home', world.ball.x, world.ball.y, 'outfield');
}

export { bestPassTarget, shootAtGoal };
