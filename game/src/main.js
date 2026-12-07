// Senja Strikers — the game loop and wiring. One job: run the match.
// Owns the canvas, the clock, the human's player, the sounds and the screens.
// The rules live in world.js, the brains in ai.js, the pictures in render.js.
import { CANVAS, STEP } from './config.js';
import { makeAudio } from './audio.js';
import { autoControlled, bestPassTarget, driveAi, shootAtGoal } from './ai.js';
import { makeInput } from './input.js';
import { drawWorld } from './render.js';
import { stageShot } from './shots.js';
import {
  EVENT_GOAL_AWAY,
  EVENT_GOAL_HOME,
  EVENT_OVER,
  createWorld,
  kickBall,
  movePlayer,
  nearestPlayer,
  passBall,
  startMatch,
  stepWorld,
} from './world.js';
import { angleTo, dist } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = makeAudio();
const input = makeInput(canvas);
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7);

const world = createWorld(seed);
let controlled = null;
let paused = false;
let lastTime = 0;
let accumulator = 0;

function switchPlayer() {
  if (!world.ball.owner) {
    controlled = autoControlled(world);
    return;
  }
  // When we have the ball, switch to the best passing option instead.
  const mates = world.players.filter((p) => p.team === 'home' && p.role !== 'keeper' && p !== controlled);
  const best = mates.sort((a, b) => dist(a.x, a.y, world.ball.x, world.ball.y) - dist(b.x, b.y, world.ball.x, world.ball.y))[0];
  if (best) controlled = best;
}

function humanDriver(w, dt) {
  if (!controlled) controlled = autoControlled(w);
  const move = input.move();
  movePlayer(w, controlled, move.x, move.y, dt, input.sprint());
  // Auto-switch to whoever traps our pass.
  if (w.ball.owner && w.ball.owner.team === 'home' && w.ball.owner !== controlled) {
    controlled = w.ball.owner;
  }
  // Loose ball nearby: run to it is automatic through auto-switch.
  if (!w.ball.owner) {
    const closest = nearestPlayer(w, 'home', w.ball.x, w.ball.y, 'outfield');
    if (closest && closest !== controlled && dist(closest.x, closest.y, w.ball.x, w.ball.y) < 60) {
      controlled = closest;
    }
  }
  if (input.consumeSwitch()) switchPlayer();
  if (input.consumePass() && w.ball.owner === controlled) {
    const aim = input.aim(controlled);
    const target = bestPassTarget(w, controlled);
    if (target) passBall(w, controlled, target);
    else {
      const angle = angleTo(controlled.x, controlled.y, aim.x, aim.y);
      kickBall(w, controlled, angle, 0.45, 0);
    }
    audio.pass();
  }
  if (input.consumeShoot() && w.ball.owner === controlled) {
    shootAtGoal(w, controlled);
    audio.kick(0.9);
  }
}

function handleEvents(events) {
  if (events & EVENT_GOAL_HOME || events & EVENT_GOAL_AWAY) {
    audio.cheer();
    audio.goalHorn();
    audio.whistle(false);
  }
  if (events & EVENT_OVER) {
    audio.whistle(true);
  }
}

function frame(time) {
  requestAnimationFrame(frame);
  if (paused) { lastTime = time; return; }
  const dt = Math.min(0.1, (time - lastTime) / 1000 || STEP);
  lastTime = time;

  if (input.consumeStart() && world.phase === 'title') {
    audio.unlock();
    startMatch(world);
    controlled = autoControlled(world);
  }
  if (input.consumeRestart() && (world.phase === 'over' || world.phase === 'goal')) {
    startMatch(world);
    controlled = autoControlled(world);
  }
  if (input.consumePause() && world.phase === 'play') paused = !paused;
  if (input.consumeShoot() && world.phase === 'title') {
    audio.unlock();
    startMatch(world);
    controlled = autoControlled(world);
  }

  accumulator += dt;
  while (accumulator >= STEP) {
    accumulator -= STEP;
    if (world.phase === 'play') {
      const events = stepWorld(world, STEP, (w, stepDt) => {
        humanDriver(w, stepDt);
        driveAi(w, stepDt, controlled);
      });
      handleEvents(events);
    } else if (world.phase === 'goal') {
      stepWorld(world, STEP, null);
    }
  }
  drawWorld(ctx, world, controlled, time / 1000);
}

// Screenshot mode: stage one deterministic scene, draw it once, stop.
// ?shot=start|play|goal|end&seed=1 — the frame is the game itself, simulated.
if (shotName) {
  const staged = stageShot(shotName, world);
  controlled = autoControlled(world);
  drawWorld(ctx, world, controlled, shotName === 'goal' ? 1.4 : 2.0);
  document.title = `Senja Strikers — shot ${staged.screen}`;
} else {
  world.phase = 'title';
  controlled = autoControlled(world);
  canvas.addEventListener('mousedown', () => {
    audio.unlock();
    if (world.phase === 'title') {
      startMatch(world);
      controlled = autoControlled(world);
    }
  });
  requestAnimationFrame((t) => { lastTime = t; requestAnimationFrame(frame); });
}
