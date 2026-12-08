// Senja Strikers — match state and rules.
// Owns the players, the ball, the clock, the score and every stoppage.
// It knows nothing about drawing or input; main.js and ai.js drive it.

import {
  CONFIG,
  FORMATION,
  formationSpot,
  attackGoalCenterX,
  goalMouthRange,
  clamp,
  distance,
} from './config.js';

function makePlayer(teamIndex, slot) {
  const spot = formationSpot(teamIndex, slot);
  return {
    team: teamIndex,
    role: FORMATION[slot].role,
    num: FORMATION[slot].num,
    name: CONFIG.teams[teamIndex].names[slot],
    x: spot.x,
    y: spot.y,
    homeX: spot.x,
    homeY: spot.y,
    vx: 0,
    vy: 0,
    tx: spot.x,
    ty: spot.y,
    facing: CONFIG.teams[teamIndex].attackDir === 1 ? 0 : Math.PI,
    stamina: CONFIG.staminaMax,
    sprinting: false,
    tackleTimer: 0,
    slideTimer: 0, // cooldown before the next slide tackle
    slideRecoverTimer: 0, // slowed while getting up from a lunge
    decideTimer: 0,
    burst: 1,
    controlled: false,
    hop: 0, // celebration hop offset, driven by the renderer
  };
}

export function createWorld(seed) {
  const world = {
    seed: seed || 1,
    players: [],
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, lastTouch: 0 },
    score: [0, 0],
    clock: CONFIG.matchLengthSeconds,
    phase: 'kickoff', // kickoff | play | dead | goal | fulltime
    phaseTimer: CONFIG.kickoffPause,
    kickoffTeam: 0,
    carrier: null,
    controlled: null,
    message: 'Kick-off!',
    messageTimer: 1.4,
    crowdExcite: 0,
    time: 0,
    paused: false,
    events: [],
    goalTeam: -1,
    lastScorer: null,
    difficulty: CONFIG.defaultDifficulty,
    // Live match stats, shown under the scoreboard and at full time.
    // Possession is seconds spent as the carrier's team; the renderer
    // turns it into a percentage.
    stats: {
      shots: [0, 0],
      onTarget: [0, 0],
      passes: [0, 0],
      tackles: [0, 0],
      saves: [0, 0],
      possession: [0, 0],
    },
    // The broadcast line at the foot of the screen. Events below
    // refresh it; it fades back to a holding line when it expires.
    commentary: 'Welcome to Senja Strikers — Senja FC in orange, Rimba FC in green.',
    commentaryTimer: 6,
    lastShotTeam: -1, // whose shot is in flight, for save detection
    lastShotBy: null,
    warnedLast30: false,
  };
  for (let t = 0; t < 2; t += 1) {
    for (let s = 0; s < FORMATION.length; s += 1) {
      world.players.push(makePlayer(t, s));
    }
  }
  resetKickoff(world, 0);
  return world;
}

// Refresh the commentary ticker. Longer lines (a goal) linger;
// routine ones make way for the next moment of play.
export function say(world, text, seconds) {
  world.commentary = text;
  world.commentaryTimer = seconds || 4;
}

export function difficultyOf(world) {
  return CONFIG.difficulties[world.difficulty] || CONFIG.difficulties[1];
}

// Possession as whole percentages that always add up to 100.
export function possessionPct(world) {
  const held = world.stats.possession;
  const total = held[0] + held[1];
  if (total <= 0) return [50, 50];
  const home = Math.round((held[0] / total) * 100);
  return [home, 100 - home];
}

export function resetKickoff(world, teamIndex) {
  const pitch = CONFIG.pitch;
  for (const p of world.players) {
    const spot = formationSpot(p.team, p.num - 1);
    p.x = spot.x;
    p.y = spot.y;
    p.tx = spot.x;
    p.ty = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.stamina = CONFIG.staminaMax;
    p.tackleTimer = 0;
    p.slideTimer = 0;
    p.slideRecoverTimer = 0;
    p.facing = CONFIG.teams[p.team].attackDir === 1 ? 0 : Math.PI;
  }
  world.ball.x = pitch.x + pitch.w / 2;
  world.ball.y = pitch.y + pitch.h / 2;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.lastTouch = teamIndex;
  // The kickoff taker is the midfield player of the restarting team.
  const taker = world.players.find(
    (p) => p.team === teamIndex && p.role === 'MF',
  );
  world.carrier = taker || null;
  if (taker) {
    taker.x = world.ball.x - CONFIG.teams[teamIndex].attackDir * 24;
    taker.y = world.ball.y + 6;
    taker.tx = taker.x;
    taker.ty = taker.y;
  }
  world.kickoffTeam = teamIndex;
  world.phase = 'kickoff';
  world.phaseTimer = CONFIG.kickoffPause;
  world.message = teamIndex === 0 ? 'Senja FC kick-off' : 'Rimba FC kick-off';
  world.messageTimer = CONFIG.kickoffPause;
  world.goalTeam = -1;
  world.lastShotTeam = -1;
  world.lastShotBy = null;
  say(
    world,
    teamIndex === 0
      ? 'Arka gets us under way for Senja — can Galang find space in behind?'
      : 'Rimba restart through Seno. Senja need to press as a unit.',
    5,
  );
  pickControlled(world);
}

export function pickControlled(world) {
  const mine = world.players.filter((p) => p.team === 0);
  let best = null;
  let bestDist = Infinity;
  for (const p of mine) {
    const d = distance(p.x, p.y, world.ball.x, world.ball.y);
    // Prefer outfield players; the keeper only takes over in a scramble.
    const weight = p.role === 'GK' ? d + 260 : d;
    if (weight < bestDist) {
      bestDist = weight;
      best = p;
    }
  }
  setControlled(world, best);
}

export function setControlled(world, player) {
  for (const p of world.players) p.controlled = false;
  world.controlled = player || null;
  if (player) player.controlled = true;
}

export function nearestPlayer(world, x, y, teamIndex, skipKeeper) {
  let best = null;
  let bestDist = Infinity;
  for (const p of world.players) {
    if (p.team !== teamIndex) continue;
    if (skipKeeper && p.role === 'GK') continue;
    const d = distance(p.x, p.y, x, y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

export function bestPassTarget(world, from) {
  const goalX = attackGoalCenterX(from.team);
  const mouth = goalMouthRange();
  let best = null;
  let bestScore = -Infinity;
  for (const mate of world.players) {
    if (mate.team !== from.team || mate === from) continue;
    const forward =
      from.team === 0 ? mate.x - from.x : from.x - mate.x;
    let nearestFoe = Infinity;
    for (const foe of world.players) {
      if (foe.team === from.team) continue;
      nearestFoe = Math.min(nearestFoe, distance(mate.x, mate.y, foe.x, foe.y));
    }
    const dist = distance(from.x, from.y, mate.x, mate.y);
    const laneBonus = mate.role === 'GK' ? -400 : 0;
    const goalThreat =
      distance(mate.x, mate.y, goalX, mouth.cy) < 300 ? 120 : 0;
    const score =
      forward * 0.9 + Math.min(nearestFoe, 220) * 0.8 - dist * 0.25 +
      laneBonus + goalThreat;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function passBall(world, from, to) {
  if (!from || !to || world.carrier !== from) return false;
  const leadX = to.x + to.vx * CONFIG.passLead;
  const leadY = to.y + to.vy * CONFIG.passLead;
  const dx = leadX - world.ball.x;
  const dy = leadY - world.ball.y;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const speed = Math.min(
    CONFIG.passSpeed + len * 0.35,
    CONFIG.maxBallSpeed,
  );
  world.ball.vx = (dx / len) * speed;
  world.ball.vy = (dy / len) * speed;
  world.ball.vz = 0;
  world.ball.lastTouch = from.team;
  world.carrier = null;
  world.lastShotTeam = -1;
  world.stats.passes[from.team] += 1;
  world.events.push({ type: 'pass', team: from.team });
  return true;
}

// Through-ball: the same release as a pass, but aimed well ahead of
// the best-placed runner at pace, so he meets it in stride behind
// the last defender instead of checking back to collect it.
export function throughBall(world, from) {
  if (!from || world.carrier !== from) return false;
  // The runner is the furthest-forward outfield team-mate, not the
  // safest pass: a through-ball to someone behind you is just a
  // clearance with extra steps.
  const dir0 = CONFIG.teams[from.team].attackDir;
  let to = null;
  let bestAdvance = -Infinity;
  for (const mate of world.players) {
    if (mate.team !== from.team || mate === from || mate.role === 'GK') continue;
    const advance = (mate.x - from.x) * dir0 + Math.abs(mate.vx) * 0.2;
    if (advance > bestAdvance) {
      bestAdvance = advance;
      to = mate;
    }
  }
  if (!to) return false;
  const dir = CONFIG.teams[from.team].attackDir;
  const leadX = to.x + to.vx * CONFIG.throughLead + dir * 90;
  const leadY = to.y + to.vy * CONFIG.throughLead;
  const dx = leadX - world.ball.x;
  const dy = leadY - world.ball.y;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  world.ball.vx = (dx / len) * CONFIG.throughSpeed;
  world.ball.vy = (dy / len) * CONFIG.throughSpeed;
  world.ball.vz = 0;
  world.ball.lastTouch = from.team;
  world.carrier = null;
  world.lastShotTeam = -1;
  world.stats.passes[from.team] += 1;
  say(world, `${from.name} slides it through for ${to.name} — in behind!`, 4);
  world.events.push({ type: 'through', team: from.team });
  return true;
}

export function shootBall(world, player, targetX, targetY, power) {
  if (!player || world.carrier !== player) return false;
  const p = clamp(power, 0.25, 1);
  const dx = targetX - world.ball.x;
  const dy = targetY - world.ball.y;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const speed = CONFIG.shootSpeed + (CONFIG.shootSpeedMax - CONFIG.shootSpeed) * p;
  world.ball.vx = (dx / len) * speed;
  world.ball.vy = (dy / len) * speed;
  world.ball.vz = CONFIG.shotLift * p;
  world.ball.lastTouch = player.team;
  world.carrier = null;
  world.stats.shots[player.team] += 1;
  // On target = the shot's line crosses the goal plane inside the
  // mouth, wherever the player happened to aim the mouse.
  const goalX = attackGoalCenterX(player.team);
  const mouth = goalMouthRange();
  if ((goalX - world.ball.x) * dx > 0) {
    const t = (goalX - world.ball.x) / dx;
    const yAtGoal = world.ball.y + dy * t;
    if (yAtGoal > mouth.top && yAtGoal < mouth.bottom) {
      world.stats.onTarget[player.team] += 1;
    }
  }
  world.lastShotTeam = player.team;
  world.lastShotBy = player;
  say(
    world,
    p > 0.75
      ? `${player.name} lets fly — thunderous strike!`
      : `${player.name} shoots for ${CONFIG.teams[player.team].short}!`,
    3.5,
  );
  world.events.push({ type: 'shoot', team: player.team, power: p });
  return true;
}

function awardGoal(world, scoringTeam) {
  world.score[scoringTeam] += 1;
  world.goalTeam = scoringTeam;
  world.lastScorer = world.lastShotBy && world.lastShotTeam === scoringTeam
    ? world.lastShotBy
    : world.players.find((p) => p.team === scoringTeam && p.role === 'FW');
  world.lastShotTeam = -1;
  world.lastShotBy = null;
  world.carrier = null;
  world.phase = 'goal';
  world.phaseTimer = CONFIG.goalCelebration;
  world.crowdExcite = 1;
  world.message = `GOAL! ${CONFIG.teams[scoringTeam].name} score!`;
  world.messageTimer = CONFIG.goalCelebration;
  say(
    world,
    world.lastScorer
      ? `GOAL! ${world.lastScorer.name} buries it — ${world.score[0]}–${world.score[1]} and the crowd is bouncing!`
      : `GOAL! ${CONFIG.teams[scoringTeam].name} strike — ${world.score[0]}–${world.score[1]}!`,
    CONFIG.goalCelebration + 1,
  );
  world.events.push({ type: 'goal', team: scoringTeam });
}

function awardThrowIn(world, exitX, exitY) {
  const awarded = world.ball.lastTouch === 0 ? 1 : 0;
  const pitch = CONFIG.pitch;
  world.ball.x = clamp(exitX, pitch.x + 30, pitch.x + pitch.w - 30);
  world.ball.y = exitY <= pitch.y ? pitch.y + 14 : pitch.y + pitch.h - 14;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  const taker = nearestPlayer(world, world.ball.x, world.ball.y, awarded, true);
  world.carrier = taker;
  if (taker) {
    taker.x = world.ball.x;
    taker.y = world.ball.y + (exitY <= pitch.y ? 26 : -26);
  }
  world.phase = 'dead';
  world.phaseTimer = CONFIG.deadBallPause;
  world.message = `Throw-in — ${CONFIG.teams[awarded].short}`;
  world.messageTimer = CONFIG.deadBallPause;
  world.lastShotTeam = -1;
  say(world, `Out of play. Throw-in to ${CONFIG.teams[awarded].name}.`, 3);
  world.events.push({ type: 'throwin', team: awarded });
}

function awardGoalKick(world, defendingTeam) {
  const pitch = CONFIG.pitch;
  const gx = defendingTeam === 0 ? pitch.x + 120 : pitch.x + pitch.w - 120;
  world.ball.x = gx;
  world.ball.y = pitch.y + pitch.h / 2;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  const taker = world.players.find(
    (p) => p.team === defendingTeam && p.role === 'GK',
  );
  world.carrier = taker || null;
  world.phase = 'dead';
  world.phaseTimer = CONFIG.deadBallPause;
  world.message = `Goal kick — ${CONFIG.teams[defendingTeam].short}`;
  world.messageTimer = CONFIG.deadBallPause;
  world.lastShotTeam = -1;
  say(
    world,
    `Wide of the post — goal kick, ${taker ? taker.name : CONFIG.teams[defendingTeam].short} to restart.`,
    3,
  );
  world.events.push({ type: 'goalkick', team: defendingTeam });
}

function movePlayer(world, p, dt, isControlled, moveX, moveY) {
  let dirX = 0;
  let dirY = 0;
  if (isControlled) {
    dirX = moveX;
    dirY = moveY;
  } else {
    const dx = p.tx - p.x;
    const dy = p.ty - p.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len > 6) {
      dirX = dx / len;
      dirY = dy / len;
    }
  }
  const base = p.role === 'GK' ? CONFIG.goalkeeperSpeed : CONFIG.aiSpeed;
  let speed = isControlled
    ? (p.sprinting ? CONFIG.playerSprintSpeed : CONFIG.playerWalkSpeed)
    : base;
  speed *= p.burst || 1;
  // Difficulty only sharpens Rimba; Senja's own AI team-mates keep
  // the same legs at every level so the human is never punished.
  if (!isControlled && p.team === 1 && p.role !== 'GK') {
    speed *= difficultyOf(world).aiSpeedFactor;
  }
  if (p.slideRecoverTimer > 0) speed *= CONFIG.slideSlowFactor;
  if (isControlled) {
    const tired = CONFIG.staminaMinSpeed +
      (1 - CONFIG.staminaMinSpeed) * (p.stamina / CONFIG.staminaMax);
    speed *= tired;
  }
  p.vx = dirX * speed;
  p.vy = dirY * speed;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (dirX !== 0 || dirY !== 0) p.facing = Math.atan2(dirY, dirX);

  // Keep everyone inside the pitch, keepers near their own goal.
  const pitch = CONFIG.pitch;
  const margin = CONFIG.playerRadius;
  if (p.role === 'GK') {
    const gx = p.team === 0 ? pitch.x : pitch.x + pitch.w;
    const minX = p.team === 0 ? gx - 10 : gx - 190;
    const maxX = p.team === 0 ? gx + 190 : gx + 10;
    p.x = clamp(p.x, minX, maxX);
  } else {
    p.x = clamp(p.x, pitch.x - 4, pitch.x + pitch.w + 4);
  }
  p.y = clamp(p.y, pitch.y + margin, pitch.y + pitch.h - margin);

  if (p.tackleTimer > 0) p.tackleTimer -= dt;
  if (p.slideTimer > 0) p.slideTimer -= dt;
  if (p.slideRecoverTimer > 0) p.slideRecoverTimer -= dt;
  if (isControlled) {
    if (p.sprinting && (dirX !== 0 || dirY !== 0)) {
      p.stamina = Math.max(0, p.stamina - CONFIG.staminaDrain * dt);
    } else {
      p.stamina = Math.min(
        CONFIG.staminaMax,
        p.stamina + CONFIG.staminaRecover * dt,
      );
    }
  } else {
    p.stamina = Math.min(
      CONFIG.staminaMax,
      p.stamina + CONFIG.staminaRecover * 0.5 * dt,
    );
  }
}

function stepBall(world, dt) {
  const b = world.ball;
  const pitch = CONFIG.pitch;
  if (world.carrier) {
    const c = world.carrier;
    b.x = c.x + Math.cos(c.facing) * CONFIG.dribbleGap;
    b.y = c.y + Math.sin(c.facing) * CONFIG.dribbleGap;
    b.z = Math.max(0, b.z - CONFIG.gravity * dt * 0.2);
    b.vx = 0;
    b.vy = 0;
    b.vz = 0;
    return;
  }

  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  b.vz -= CONFIG.gravity * dt;
  if (b.z <= 0) {
    b.z = 0;
    if (Math.abs(b.vz) > 90) b.vz = -b.vz * 0.35;
    else b.vz = 0;
  }
  const damp = b.z === 0
    ? Math.exp(-CONFIG.ballFriction * dt)
    : Math.exp(-CONFIG.airDrag * dt);
  b.vx *= damp;
  b.vy *= damp;
  const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
  if (speed > CONFIG.maxBallSpeed) {
    b.vx = (b.vx / speed) * CONFIG.maxBallSpeed;
    b.vy = (b.vy / speed) * CONFIG.maxBallSpeed;
  }

  // Goal detection and the goal frame.
  const mouth = goalMouthRange();
  const inMouth = b.y > mouth.top && b.y < mouth.bottom;
  if (b.x < pitch.x) {
    if (inMouth && b.z < CONFIG.crossbarHeight) {
      if (b.x < pitch.x - 6) {
        awardGoal(world, 1); // Rimba attacked the left goal
        return;
      }
    } else if (inMouth && b.z >= CONFIG.crossbarHeight) {
      b.x = pitch.x;
      b.vx = Math.abs(b.vx) * CONFIG.wallBounce; // off the bar, back out
    } else if (b.x < pitch.x - CONFIG.goalDepth) {
      awardGoalKick(world, 0);
      return;
    }
  }
  if (b.x > pitch.x + pitch.w) {
    if (inMouth && b.z < CONFIG.crossbarHeight) {
      if (b.x > pitch.x + pitch.w + 6) {
        awardGoal(world, 0); // Senja attacked the right goal
        return;
      }
    } else if (inMouth && b.z >= CONFIG.crossbarHeight) {
      b.x = pitch.x + pitch.w;
      b.vx = -Math.abs(b.vx) * CONFIG.wallBounce;
    } else if (b.x > pitch.x + pitch.w + CONFIG.goalDepth) {
      awardGoalKick(world, 1);
      return;
    }
  }

  // Throw-ins off the long sides.
  if (b.y < pitch.y - 2) {
    awardThrowIn(world, b.x, pitch.y);
    return;
  }
  if (b.y > pitch.y + pitch.h + 2) {
    awardThrowIn(world, b.x, pitch.y + pitch.h);
    return;
  }

  // A slow ball near a player is trapped and controlled. Keepers
  // get strong hands: they can gather a much faster shot than an
  // outfielder can trap, which is what makes a save a save.
  if (b.z < 26 && speed < 780) {
    let best = null;
    let bestDist = Infinity;
    for (const p of world.players) {
      if (speed >= 540 && p.role !== 'GK') continue;
      const d = distance(p.x, p.y, b.x, b.y);
      if (d < CONFIG.controlRadius && d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    if (best) {
      const prev = world.carrier;
      // A keeper gathering a shot from the other side is a save.
      if (
        best.role === 'GK' &&
        world.lastShotTeam !== -1 &&
        world.lastShotTeam !== best.team
      ) {
        world.stats.saves[best.team] += 1;
        say(world, `Saved by ${best.name}! Strong hands from the keeper.`, 4);
        world.events.push({ type: 'save', team: best.team });
      }
      world.lastShotTeam = -1;
      world.lastShotBy = null;
      world.carrier = best;
      b.vx = 0;
      b.vy = 0;
      if (prev !== best) {
        world.events.push({ type: 'trap', team: best.team });
        if (best.team === 0) setControlled(world, best);
        else pickControlled(world);
      }
    }
  }
}

function tryTackles(world) {
  const carrier = world.carrier;
  if (!carrier) return;
  for (const foe of world.players) {
    if (foe.team === carrier.team || foe.tackleTimer > 0) continue;
    if (distance(foe.x, foe.y, carrier.x, carrier.y) < CONFIG.tackleRadius) {
      foe.tackleTimer = CONFIG.tackleCooldown;
      carrier.tackleTimer = CONFIG.tackleCooldown;
      world.stats.tackles[foe.team] += 1;
      say(world, `${foe.name} nicks it off ${carrier.name} — turnover!`, 3);
      world.carrier = foe;
      world.ball.lastTouch = foe.team;
      world.events.push({ type: 'tackle', team: foe.team });
      if (foe.team === 0) setControlled(world, foe);
      else pickControlled(world);
      return;
    }
  }
}

// Slide tackle (F): the controlled player lunges. Inside slideRange
// of an opposing carrier he wins the ball cleanly; from further out
// — or with nobody to tackle — he still goes to ground, slowed while
// he gets up, so spamming it is a real risk near your own goal.
export function slideTackle(world) {
  const p = world.controlled;
  if (!p || world.phase !== 'play' || p.slideTimer > 0) return false;
  p.slideTimer = CONFIG.slideCooldown;
  p.slideRecoverTimer = CONFIG.slideRecover;
  const carrier = world.carrier;
  if (
    carrier &&
    carrier.team !== p.team &&
    distance(p.x, p.y, carrier.x, carrier.y) < CONFIG.slideRange
  ) {
    carrier.tackleTimer = CONFIG.tackleCooldown;
    world.carrier = p;
    world.ball.lastTouch = p.team;
    world.stats.tackles[p.team] += 1;
    say(world, `Crunching slide from ${p.name} — ball won!`, 3.5);
    world.events.push({ type: 'slide', team: p.team, won: true });
    return true;
  }
  say(world, `${p.name} slides in and misses — he's on the deck!`, 3);
  world.events.push({ type: 'slide', team: p.team, won: false });
  return false;
}

// control: { moveX, moveY, sprint } for the human player.
export function stepWorld(world, dt, control) {
  world.time += dt;
  if (world.messageTimer > 0) world.messageTimer -= dt;
  if (world.commentaryTimer > 0) world.commentaryTimer -= dt;
  if (world.crowdExcite > 0) {
    world.crowdExcite = Math.max(0, world.crowdExcite - dt * 0.25);
  }
  if (world.paused) return;

  if (world.phase === 'kickoff') {
    world.phaseTimer -= dt;
    for (const p of world.players) movePlayer(world, p, dt, false, 0, 0);
    if (world.phaseTimer <= 0) {
      world.phase = 'play';
      world.message = '';
    }
    return;
  }
  if (world.phase === 'goal') {
    world.phaseTimer -= dt;
    // Scorers jog toward the corner; everyone else eases off.
    for (const p of world.players) {
      if (p.team === world.goalTeam) {
        p.tx = p.homeX;
        p.ty = p.homeY;
      }
      movePlayer(world, p, dt, false, 0, 0);
    }
    if (world.phaseTimer <= 0) {
      resetKickoff(world, world.goalTeam === 0 ? 1 : 0);
    }
    return;
  }
  if (world.phase === 'dead') {
    world.phaseTimer -= dt;
    if (world.phaseTimer <= 0) {
      world.phase = 'play';
      world.message = '';
    }
    return;
  }
  if (world.phase === 'fulltime') return;
  if (world.phase !== 'play') return;

  world.clock -= dt;
  if (world.carrier) world.stats.possession[world.carrier.team] += dt;
  if (world.clock <= 30 && !world.warnedLast30) {
    world.warnedLast30 = true;
    say(
      world,
      world.score[0] === world.score[1]
        ? 'Thirty seconds left and we are level — who wants the winner?'
        : 'Thirty seconds left — the leaders just have to see this out!',
      5,
    );
  }
  if (world.clock <= 0) {
    world.clock = 0;
    world.phase = 'fulltime';
    world.carrier = null;
    world.message = 'Full time!';
    world.messageTimer = 999;
    say(
      world,
      world.score[0] === world.score[1]
        ? 'Full time — honours even under the lights.'
        : `Full time! ${CONFIG.teams[world.score[0] > world.score[1] ? 0 : 1].name} take the spoils.`,
      999,
    );
    world.events.push({ type: 'fulltime' });
    return;
  }

  const prevCarrier = world.carrier;
  for (const p of world.players) {
    const isControlled = p === world.controlled;
    if (isControlled) {
      p.sprinting = Boolean(control && control.sprint);
      movePlayer(world, p, dt, true, control ? control.moveX : 0, control ? control.moveY : 0);
    } else {
      movePlayer(world, p, dt, false, 0, 0);
    }
  }
  stepBall(world, dt);
  if (world.phase === 'play') tryTackles(world);
  if (prevCarrier !== world.carrier && world.carrier && world.carrier.team === 0) {
    setControlled(world, world.carrier);
  }
}
