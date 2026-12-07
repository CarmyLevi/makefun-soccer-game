// Senja Strikers — deterministic staged scenes for screenshots.
// ?shot=start|play|goal|end&seed=1 puts the match in a fixed, readable
// moment. The scenes are built only from world state and the seeded
// helper, so the same query always stages the same picture.

import { CONFIG, clamp } from './config.js';
import { makeRng } from './random.js';
import { resetKickoff, setControlled } from './world.js';

function placeLooseBall(world, x, y, vx, vy) {
  world.carrier = null;
  world.ball.x = x;
  world.ball.y = y;
  world.ball.z = 0;
  world.ball.vx = vx;
  world.ball.vy = vy;
  world.ball.vz = 0;
}

export function stageShot(world, name, seed) {
  const rng = makeRng(seed || 1);
  const pitch = CONFIG.pitch;
  const cx = pitch.x + pitch.w / 2;
  const cy = pitch.y + pitch.h / 2;

  if (name === 'start') {
    // Kick-off: both teams in formation, Senja about to start us off.
    resetKickoff(world, 0);
    world.phase = 'kickoff';
    world.phaseTimer = 99; // hold the title frame for the screenshot
    world.message = 'Senja FC kick-off';
    world.messageTimer = 99;
    world.clock = CONFIG.matchLengthSeconds;
    world.score = [0, 0];
    return;
  }

  if (name === 'play') {
    // Open play, midway through the first half: Senja's forward has
    // the ball on the run, a Rimba defender closing in, Senja 1–0 up.
    resetKickoff(world, 0);
    world.phase = 'play';
    world.phaseTimer = 0;
    world.message = '';
    world.messageTimer = 0;
    world.clock = 74;
    world.score = [1, 0];
    const carrier = world.players.find(
      (p) => p.team === 0 && p.role === 'FW',
    );
    carrier.x = cx - 60;
    carrier.y = cy - 70;
    carrier.facing = 0.3;
    carrier.tx = cx + 200;
    carrier.ty = cy - 40;
    world.carrier = carrier;
    world.ball.x = carrier.x + 20;
    world.ball.y = carrier.y + 6;
    setControlled(world, carrier);
    // A Rimba defender pressing from a fair distance, a Senja
    // midfielder offering a lane. The presser starts far enough out
    // that the settling steps turn it into a chase, not a pile-up.
    const presser = world.players.find(
      (p) => p.team === 1 && p.role === 'DF' && p.num === 2,
    );
    presser.x = cx + 190;
    presser.y = cy - 190;
    presser.tx = carrier.x;
    presser.ty = carrier.y;
    const mate = world.players.find(
      (p) => p.team === 0 && p.role === 'MF',
    );
    mate.x = cx - 260;
    mate.y = cy + 120;
    mate.tx = cx - 140;
    mate.ty = cy + 60;
    // The far winger is already making a run in behind.
    const winger = world.players.find(
      (p) => p.team === 0 && p.role === 'DF' && p.num === 3,
    );
    winger.x = cx + 260;
    winger.y = cy - 170;
    winger.tx = cx + 380;
    winger.ty = cy - 170;
    // Rimba's midfielder holds his formation spot right next to the
    // staged carrier, so park him deeper as a tracking-back midfielder
    // instead of letting him stand on top of the ball.
    const rimbaMid = world.players.find(
      (p) => p.team === 1 && p.role === 'MF',
    );
    rimbaMid.x = cx + 150;
    rimbaMid.y = cy + 160;
    rimbaMid.tx = cx + 150;
    rimbaMid.ty = cy + 160;
    world.crowdExcite = 0.15;
    return;
  }

  if (name === 'goal') {
    // The moment after Senja's second: the ball is in the net, the
    // crowd is on its feet, the board reads 2–0.
    resetKickoff(world, 0);
    world.phase = 'goal';
    world.phaseTimer = 99; // hold the celebration for the screenshot
    world.goalTeam = 0;
    world.score = [2, 0];
    world.clock = 58;
    world.message = 'GOAL! Senja FC score!';
    world.messageTimer = 99;
    world.crowdExcite = 1;
    // Ball tucked inside the right-hand net.
    placeLooseBall(world, pitch.x + pitch.w + 14, cy + 18, 0, 0);
    world.ball.lastTouch = 0;
    // The scorer wheels away toward the corner; teammates follow.
    const scorer = world.players.find(
      (p) => p.team === 0 && p.role === 'FW',
    );
    scorer.x = pitch.x + pitch.w - 170;
    scorer.y = cy + 190;
    scorer.tx = scorer.x;
    scorer.ty = scorer.y;
    const mate = world.players.find(
      (p) => p.team === 0 && p.role === 'MF',
    );
    mate.x = pitch.x + pitch.w - 260;
    mate.y = cy + 150;
    mate.tx = mate.x;
    mate.ty = mate.y;
    // The beaten keeper is down on the goal line.
    const keeper = world.players.find(
      (p) => p.team === 1 && p.role === 'GK',
    );
    keeper.x = pitch.x + pitch.w - 30;
    keeper.y = cy + 90;
    keeper.tx = keeper.x;
    keeper.ty = keeper.y;
    // A couple of loose balls worth of chaos: sprinkle the other
    // outfielders with seeded offsets so the scene feels alive.
    for (const p of world.players) {
      if (p === scorer || p === mate || p === keeper) continue;
      p.x = clamp(p.x + rng.range(-70, 70), pitch.x, pitch.x + pitch.w);
      p.y = clamp(p.y + rng.range(-50, 50), pitch.y + 20, pitch.y + pitch.h - 20);
      p.tx = p.x;
      p.ty = p.y;
    }
    return;
  }

  if (name === 'end') {
    // Full time: the clock is at zero, Senja have held on 2–1.
    resetKickoff(world, 0);
    world.phase = 'fulltime';
    world.phaseTimer = 0;
    world.score = [2, 1];
    world.clock = 0;
    world.message = 'Full time!';
    world.messageTimer = 99;
    world.carrier = null;
    placeLooseBall(world, cx + 90, cy - 60, 0, 0);
    world.crowdExcite = 0.35;
    // Players drifting toward the centre for the handshakes.
    for (const p of world.players) {
      p.x = clamp(
        p.x + (cx - p.x) * 0.45 + rng.range(-40, 40),
        pitch.x,
        pitch.x + pitch.w,
      );
      p.y = clamp(
        p.y + (cy - p.y) * 0.45 + rng.range(-30, 30),
        pitch.y + 20,
        pitch.y + pitch.h - 20,
      );
      p.tx = p.x;
      p.ty = p.y;
    }
    return;
  }

  // Unknown shot name: fall back to the kick-off scene.
  stageShot(world, 'start', seed);
}
