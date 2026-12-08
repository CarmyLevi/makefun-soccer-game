// Senja Strikers — game loop and wiring.
// Reads ?shot= to stage a screenshot scene, otherwise runs the match:
// input -> AI -> world -> render, with sounds on the events the world
// reports each step.

import { CONFIG, clamp } from './config.js';
import {
  createWorld,
  stepWorld,
  passBall,
  throughBall,
  slideTackle,
  shootBall,
  bestPassTarget,
  pickControlled,
  resetKickoff,
  say,
} from './world.js';
import { updateAI, maybeComputerPass } from './ai.js';
import { Input } from './input.js';
import { draw } from './render.js';
import { SoundFX } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = parseInt(params.get('seed') || '1', 10) || 1;

const world = createWorld(seed);
const sfx = new SoundFX();

function drainEvents() {
  for (const ev of world.events) {
    if (ev.type === 'pass') sfx.pass();
    else if (ev.type === 'through') sfx.pass();
    else if (ev.type === 'shoot') sfx.kick(ev.power);
    else if (ev.type === 'tackle') sfx.kick(0.4);
    else if (ev.type === 'slide') sfx.kick(ev.won ? 0.55 : 0.25);
    else if (ev.type === 'save') sfx.cheer();
    else if (ev.type === 'goal') {
      sfx.cheer();
      sfx.whistle(false);
    } else if (ev.type === 'fulltime') {
      sfx.whistle(true);
      sfx.cheer();
    }
  }
  world.events.length = 0;
}

function humanPass() {
  sfx.ensure();
  if (world.phase !== 'play' || !world.carrier) return;
  if (world.carrier.team !== 0) return;
  const target = bestPassTarget(world, world.carrier);
  if (target) passBall(world, world.carrier, target);
}

function humanShoot(targetX, targetY, power) {
  sfx.ensure();
  if (world.phase !== 'play' || !world.carrier) return;
  if (world.carrier.team !== 0) return;
  shootBall(world, world.carrier, targetX, targetY, power);
}

const input = new Input(canvas, {
  onPass: humanPass,
  onThrough: () => {
    sfx.ensure();
    if (world.phase !== 'play' || !world.carrier) return;
    if (world.carrier.team !== 0) return;
    throughBall(world, world.carrier);
  },
  onSlide: () => {
    sfx.ensure();
    slideTackle(world);
  },
  onDifficulty: (level) => {
    sfx.ensure();
    world.difficulty = clamp(level, 0, CONFIG.difficulties.length - 1);
    say(
      world,
      `Difficulty set to ${CONFIG.difficulties[world.difficulty].name} — Rimba adjust their press.`,
      4,
    );
  },
  onShoot: humanShoot,
  onSwitch: () => {
    sfx.ensure();
    pickControlled(world);
  },
  onRestart: () => {
    sfx.ensure();
    const keepDifficulty = world.difficulty;
    const fresh = createWorld(seed);
    fresh.difficulty = keepDifficulty;
    // Swap the fresh state into the live world object in place, so the
    // loop, the renderer and the input hooks keep working.
    for (const key of Object.keys(world)) delete world[key];
    Object.assign(world, fresh);
  },
  onPause: () => {
    if (world.phase === 'play' || world.paused) {
      world.paused = !world.paused;
    }
  },
});

// First gesture unlocks audio in the browser.
window.addEventListener('pointerdown', () => sfx.ensure(), { once: true });
window.addEventListener('keydown', () => sfx.ensure(), { once: true });

function renderFrame() {
  draw(ctx, world, {
    aim: { x: input.mouse.x, y: input.mouse.y },
    charging: input.charging,
    chargePower: input.chargePower,
  });
}

if (shotName) {
  // Screenshot mode: stage the scene, settle it for a few fixed steps
  // so dribbles and runs look natural, then paint one still frame.
  stageShot(world, shotName, seed);
  if (shotName === 'play') {
    for (let i = 0; i < 24; i += 1) {
      updateAI(world, 1 / 60);
      stepWorld(world, 1 / 60, { moveX: 0.55, moveY: 0.12, sprint: false });
    }
    // The staged carrier must still own the ball after settling.
    const carrier = world.players.find((p) => p.team === 0 && p.role === 'FW');
    if (carrier && !world.carrier) {
      world.carrier = carrier;
      world.ball.x = carrier.x + 20;
      world.ball.y = carrier.y + 6;
    }
  }
  world.time = 1.35; // freeze the crowd mid-bounce for a lively frame
  renderFrame();
  window.__shotReady = true;
} else {
  let last = performance.now();
  function frame(now) {
    const dt = clamp((now - last) / 1000, 0, 1 / 20);
    last = now;
    input.tick(dt);
    const move = input.moveVector();
    // The AI only thinks once the whistle has gone: during kick-off
    // the teams hold formation, so nobody can pre-run a press and
    // steal the ball before play has fairly started.
    if (world.phase === 'play') {
      updateAI(world, dt);
      maybeComputerPass(world);
    }
    stepWorld(world, dt, {
      moveX: move.x,
      moveY: move.y,
      sprint: input.sprinting,
    });
    drainEvents();
    // Auto-switch control to the nearest Senja player when Rimba win
    // the ball back, so the human is never stranded far from play.
    if (
      world.phase === 'play' &&
      world.carrier &&
      world.carrier.team === 1 &&
      world.controlled &&
      Math.hypot(
        world.controlled.x - world.ball.x,
        world.controlled.y - world.ball.y,
      ) > 420
    ) {
      pickControlled(world);
    }
    renderFrame();
    requestAnimationFrame(frame);
  }
  renderFrame();
  requestAnimationFrame(frame);
}

// Exposed for the hand-in smoke test and for debugging in the console.
window.__senja = { world, CONFIG };
