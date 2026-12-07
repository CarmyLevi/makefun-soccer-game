// Senja Strikers — screenshot scenes. One job: put the world into a named frame
// (start, play, goal, end) by playing the real rules forward from a fresh world
// with a fixed seed and a simple autopilot, so the same seed always gives the
// same frame and the picture is what a short game really looks like.
import { STEP } from './config.js';
import { autoControlled, driveAi, shootAtGoal } from './ai.js';
import { movePlayer, startMatch, stepWorld } from './world.js';
import { angleTo, dist } from './random.js';

const START_SECONDS = 3;
const PLAY_SECONDS = 38;
const END_LIMIT_SECONDS = 900;

function autopilotMove(world, dt) {
  // The home side plays itself: the controlled player chases the ball, and
  // when they have it they dribble at the goal and shoot in range.
  const controlled = autoControlled(world);
  const ball = world.ball;
  if (!controlled) return;
  const d = dist(controlled.x, controlled.y, ball.x, ball.y);
  if (ball.owner === controlled) {
    const goalX = 90 + 1100;
    const goalY = 84 + 280;
    const dGoal = dist(controlled.x, controlled.y, goalX, goalY);
    if (dGoal < 300 && controlled.kickCooldown <= 0) {
      shootAtGoal(world, controlled);
      return;
    }
    const angle = angleTo(controlled.x, controlled.y, goalX, goalY);
    movePlayer(world, controlled, Math.cos(angle), Math.sin(angle), dt, dGoal > 420);
    return;
  }
  if (d < 26) {
    movePlayer(world, controlled, 0, 0, dt, false);
    return;
  }
  const angle = angleTo(controlled.x, controlled.y, ball.x, ball.y);
  movePlayer(world, controlled, Math.cos(angle), Math.sin(angle), dt, d > 140);
}

// Step the world with the home side on autopilot and the away side on AI.
function simulate(world, seconds, untilGoal = false) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (untilGoal && world.phase === 'goal') return true;
    if (world.phase === 'over') return true;
    const events = stepWorld(world, STEP, (w, dt) => {
      autopilotMove(w, dt);
      driveAi(w, dt, autoControlled(w));
    });
    void events;
  }
  return world.phase === 'goal' || world.phase === 'over';
}

/**
 * Set `world` to the named scene (start, play, goal or end) and return the
 * screen the renderer should draw over it.
 */
export function stageShot(name, world) {
  startMatch(world);
  if (name === 'start') {
    world.phase = 'title';
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      stepWorld(world, STEP, (w, dt) => driveAi(w, dt, null));
    }
    world.phase = 'title';
    return { screen: 'title' };
  }
  if (name === 'goal') {
    // Play until someone scores (the autopilot shoots in range), then let the
    // celebration run so the banner and the jumping crowd are in the frame.
    simulate(world, END_LIMIT_SECONDS, true);
    if (world.phase === 'goal') {
      for (let i = 0; i < 1.4 / STEP; i += 1) stepWorld(world, STEP, null);
      return { screen: 'goal' };
    }
    return { screen: 'play' };
  }
  if (name === 'end') {
    simulate(world, END_LIMIT_SECONDS, false);
    if (world.phase !== 'over') {
      world.phase = 'over';
      world.phaseTime = 0;
    }
    return { screen: 'over' };
  }
  simulate(world, PLAY_SECONDS, false);
  return { screen: 'play' };
}
