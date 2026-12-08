// Senja Strikers — canvas drawing.
// Pitch, goals, kits, ball and shadow, a crowd that jumps when a goal
// goes in, the scoreboard, and the kick-off / goal / full-time screens.

import { CONFIG, goalMouthRange, clamp } from './config.js';
import { makeRng } from './random.js';
import { possessionPct, difficultyOf } from './world.js';

// The crowd is fixed for the life of the page: same seats every frame.
const crowdRng = makeRng(20261207);
const CROWD = [];
(function buildCrowd() {
  const pitch = CONFIG.pitch;
  const palette = ['#ff5a5a', '#ffd166', '#7ec8ff', '#f4f4f4', '#ff9de2', '#9dffb0'];
  for (let i = 0; i < CONFIG.crowdCount; i += 1) {
    const top = i % 2 === 0;
    CROWD.push({
      x: crowdRng.range(pitch.x - 40, pitch.x + pitch.w + 40),
      y: top
        ? crowdRng.range(18, pitch.y - 16)
        : crowdRng.range(pitch.y + pitch.h + 16, CONFIG.canvasHeight - 14),
      r: crowdRng.range(4, 7),
      color: palette[Math.floor(crowdRng.next() * palette.length)],
      phase: crowdRng.range(0, Math.PI * 2),
      speed: crowdRng.range(7, 12),
    });
  }
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return `${m}:${rest < 10 ? '0' : ''}${rest}`;
}

function drawCrowd(ctx, world) {
  const excite = world.crowdExcite;
  for (const fan of CROWD) {
    const bounce = excite > 0.03
      ? Math.abs(Math.sin(world.time * fan.speed + fan.phase)) * 13 * excite
      : Math.sin(world.time * 1.4 + fan.phase) * 1.2;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - bounce, fan.r, 0, Math.PI * 2);
    ctx.fill();
    // Arms up when the crowd is celebrating.
    if (excite > 0.4) {
      ctx.strokeStyle = fan.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fan.x - fan.r, fan.y - bounce - 2);
      ctx.lineTo(fan.x - fan.r - 4, fan.y - bounce - 10);
      ctx.moveTo(fan.x + fan.r, fan.y - bounce - 2);
      ctx.lineTo(fan.x + fan.r + 4, fan.y - bounce - 10);
      ctx.stroke();
    }
  }
}

function drawPitch(ctx) {
  const p = CONFIG.pitch;
  // Mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? CONFIG.colors.pitchLight : CONFIG.colors.pitchDark;
    ctx.fillRect(p.x + (i * p.w) / stripes, p.y, p.w / stripes, p.h);
  }
  ctx.strokeStyle = CONFIG.colors.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(p.x, p.y, p.w, p.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(p.x + p.w / 2, p.y);
  ctx.lineTo(p.x + p.w / 2, p.y + p.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = CONFIG.colors.line;
  ctx.beginPath();
  ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const edge = side === 0 ? p.x : p.x + p.w;
    const dir = side === 0 ? 1 : -1;
    const cy = p.y + p.h / 2;
    ctx.strokeRect(
      dir === 1 ? edge : edge - 150,
      cy - 130,
      150,
      260,
    );
    ctx.strokeRect(
      dir === 1 ? edge : edge - 62,
      cy - 74,
      62,
      148,
    );
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(edge + dir * 104, cy, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [p.x, p.y, 0],
    [p.x + p.w, p.y, Math.PI / 2],
    [p.x + p.w, p.y + p.h, Math.PI],
    [p.x, p.y + p.h, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const p = CONFIG.pitch;
  const mouth = goalMouthRange();
  for (const side of [0, 1]) {
    const lineX = side === 0 ? p.x : p.x + p.w;
    const dir = side === 0 ? -1 : 1;
    const backX = lineX + dir * CONFIG.goalDepth;
    // Net: light mesh behind the line.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(
      Math.min(lineX, backX),
      mouth.top,
      CONFIG.goalDepth,
      mouth.bottom - mouth.top,
    );
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= CONFIG.goalDepth; gx += 6) {
      ctx.beginPath();
      ctx.moveTo(lineX + dir * gx, mouth.top);
      ctx.lineTo(lineX + dir * gx, mouth.bottom);
      ctx.stroke();
    }
    for (let gy = mouth.top; gy <= mouth.bottom; gy += 12) {
      ctx.beginPath();
      ctx.moveTo(lineX, gy);
      ctx.lineTo(backX, gy);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(lineX, mouth.top);
    ctx.lineTo(backX, mouth.top);
    ctx.lineTo(backX, mouth.bottom);
    ctx.lineTo(lineX, mouth.bottom);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lineX, mouth.top, 5, 0, Math.PI * 2);
    ctx.arc(lineX, mouth.bottom, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, world, p) {
  const team = CONFIG.teams[p.team];
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 12, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ring on the controlled player.
  if (p.controlled) {
    ctx.strokeStyle = CONFIG.colors.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, CONFIG.playerRadius + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: shirt circle with a darker base ring.
  ctx.fillStyle = team.shirtDark;
  ctx.beginPath();
  ctx.arc(p.x, p.y, CONFIG.playerRadius + 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, CONFIG.playerRadius, 0, Math.PI * 2);
  ctx.fill();
  // Keeper wears gloves: two pale dots toward the ball.
  if (p.role === 'GK') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x - 5, p.y + 3, 3, 0, Math.PI * 2);
    ctx.arc(p.x + 5, p.y + 3, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Shirt number.
  ctx.fillStyle = team.trim;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // Direction tick so runs read clearly.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(
    p.x + Math.cos(p.facing) * (CONFIG.playerRadius + 5),
    p.y + Math.sin(p.facing) * (CONFIG.playerRadius + 5),
  );
  ctx.stroke();
  // Name label over the player who matters right now: the one you
  // control, the carrier, or the scorer during a celebration.
  const labelled =
    p.controlled ||
    world.carrier === p ||
    (world.phase === 'goal' && world.lastScorer === p);
  if (labelled && p.name) {
    ctx.font = 'bold 11px sans-serif';
    const label = `${p.num} ${p.name.toUpperCase()}`;
    const tw = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(6,26,14,0.78)';
    roundRect(ctx, p.x - tw / 2, p.y - CONFIG.playerRadius - 24, tw, 16, 8);
    ctx.fill();
    ctx.fillStyle = p.controlled ? CONFIG.colors.accent : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, p.x, p.y - CONFIG.playerRadius - 15.5);
  }
  // Slide-tackle cooldown pip: a small arc that refills under the
  // controlled player, so F never feels like it silently ate input.
  if (p.controlled && p.slideTimer > 0) {
    const ratio = 1 - clamp(p.slideTimer / CONFIG.slideCooldown, 0, 1);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(
      p.x, p.y, CONFIG.playerRadius + 11,
      -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2,
    );
    ctx.stroke();
  }
  // Stamina bar under the controlled player.
  if (p.controlled) {
    const w = 40;
    const ratio = clamp(p.stamina / CONFIG.staminaMax, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, p.x - w / 2, p.y + 24, w, 6, 3);
    ctx.fill();
    ctx.fillStyle = ratio > 0.35 ? '#7CFC9A' : '#ffb347';
    if (ratio > 0.02) {
      roundRect(ctx, p.x - w / 2 + 1, p.y + 25, (w - 2) * ratio, 4, 2);
      ctx.fill();
    }
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  const lift = b.z * 0.45;
  const shadowScale = clamp(1 - b.z / 420, 0.45, 1);
  // The shadow never leaves the grass, so a rising shot reads as height.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(
    b.x, b.y + 6, CONFIG.ballRadius * shadowScale + 2, 4 * shadowScale + 1,
    0, 0, Math.PI * 2,
  );
  ctx.fill();
  const by = b.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, by, CONFIG.ballRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c1c1c';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath();
  ctx.arc(b.x - 2, by - 1, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x + 4, by + 3, 1.6, 0, Math.PI * 2);
  ctx.arc(b.x - 5, by + 4, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawAim(ctx, world, aim) {
  const carrier = world.carrier;
  if (!carrier || carrier.team !== 0 || !aim) return;
  ctx.strokeStyle = 'rgba(255,179,71,0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(world.ball.x, world.ball.y);
  ctx.lineTo(aim.x, aim.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = CONFIG.colors.accent;
  ctx.beginPath();
  ctx.arc(aim.x, aim.y, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, world) {
  const w = 560;
  const x = (CONFIG.canvasWidth - w) / 2;
  const y = 14;
  const h = 56;
  ctx.fillStyle = CONFIG.colors.board;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Home side.
  ctx.fillStyle = CONFIG.teams[0].shirt;
  ctx.beginPath();
  ctx.arc(x + 34, y + h / 2, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SENJA', x + 56, y + h / 2);
  // Away side.
  ctx.fillStyle = CONFIG.teams[1].shirt;
  ctx.beginPath();
  ctx.arc(x + w - 34, y + h / 2, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText('RIMBA', x + w - 56, y + h / 2);
  // Score, big in the middle.
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(
    `${world.score[0]}  –  ${world.score[1]}`,
    x + w / 2,
    y + h / 2 - 8,
  );
  // Clock underneath the score.
  ctx.font = 'bold 14px sans-serif';
  ctx.fillStyle = CONFIG.colors.accent;
  ctx.fillText(formatClock(world.clock), x + w / 2, y + h / 2 + 18);
  // Phase tag on the right of the board.
  if (world.phase === 'fulltime') {
    ctx.fillStyle = '#ff6b6b';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('FT', x + w + 14, y + h / 2);
  }
}

// Live stats strip tucked under the scoreboard: possession split as
// a two-colour bar, then shots / on target / passes for both sides.
function drawStatsStrip(ctx, world) {
  const w = 560;
  const x = (CONFIG.canvasWidth - w) / 2;
  const y = 74;
  const h = 20;
  const poss = possessionPct(world);
  const s = world.stats;
  ctx.fillStyle = 'rgba(13,31,20,0.88)';
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  // Possession bar on the left third of the strip.
  const barX = x + 12;
  const barW = 150;
  ctx.fillStyle = CONFIG.teams[1].shirt;
  roundRect(ctx, barX, y + 6, barW, 8, 4);
  ctx.fill();
  ctx.fillStyle = CONFIG.teams[0].shirt;
  if (poss[0] > 2) {
    roundRect(ctx, barX, y + 6, (barW * poss[0]) / 100, 8, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `Poss ${poss[0]}%–${poss[1]}%`,
    barX + barW + 10,
    y + h / 2 + 0.5,
  );
  ctx.textAlign = 'right';
  ctx.fillText(
    `Shots ${s.shots[0]}–${s.shots[1]}  •  On target ${s.onTarget[0]}–${s.onTarget[1]}  •  Passes ${s.passes[0]}–${s.passes[1]}`,
    x + w - 12,
    y + h / 2 + 0.5,
  );
}

// Broadcast radar in the top-left: every player as a kit-coloured
// dot, the ball in white, the controlled player ringed in amber.
function drawMinimap(ctx, world) {
  const w = 196;
  const h = 96;
  const x = 14;
  const y = 12;
  const pitch = CONFIG.pitch;
  ctx.fillStyle = 'rgba(13,31,20,0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('RADAR', x + 10, y + 11);
  const mx = x + 10;
  const my = y + 20;
  const mw = w - 20;
  const mh = h - 30;
  ctx.fillStyle = 'rgba(47,158,79,0.55)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect(mx, my, mw, mh);
  ctx.beginPath();
  ctx.moveTo(mx + mw / 2, my);
  ctx.lineTo(mx + mw / 2, my + mh);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mx + mw / 2, my + mh / 2, 11, 0, Math.PI * 2);
  ctx.stroke();
  const plot = (px, py) => [
    mx + clamp((px - pitch.x) / pitch.w, 0, 1) * mw,
    my + clamp((py - pitch.y) / pitch.h, 0, 1) * mh,
  ];
  for (const p of world.players) {
    const [dx, dy] = plot(p.x, p.y);
    ctx.fillStyle = CONFIG.teams[p.team].shirt;
    ctx.beginPath();
    ctx.arc(dx, dy, 4, 0, Math.PI * 2);
    ctx.fill();
    if (p.controlled) {
      ctx.strokeStyle = CONFIG.colors.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dx, dy, 6.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const [bx, by] = plot(world.ball.x, world.ball.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c1c1c';
  ctx.lineWidth = 1;
  ctx.stroke();
}

// Difficulty badge top-right, mirroring the radar, with the keys
// that change it so the option is discoverable mid-match.
function drawDifficultyBadge(ctx, world) {
  const w = 196;
  const h = 52;
  const x = CONFIG.canvasWidth - w - 14;
  const y = 12;
  ctx.fillStyle = 'rgba(13,31,20,0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('DIFFICULTY  •  KEYS 1 / 2 / 3', x + w / 2, y + 13);
  ctx.fillStyle = CONFIG.colors.accent;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(difficultyOf(world).name.toUpperCase(), x + w / 2, y + 35);
}

// Commentary ticker along the foot of the pitch: the latest moment
// of the match in words, fading to a holding line between events.
function drawCommentary(ctx, world) {
  const w = 820;
  const h = 30;
  const x = (CONFIG.canvasWidth - w) / 2;
  const y = CONFIG.pitch.y + CONFIG.pitch.h + 10;
  ctx.fillStyle = 'rgba(13,31,20,0.92)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,0.55)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.fillStyle = CONFIG.colors.accent;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('LIVE', x + 14, y + h / 2 + 0.5);
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px sans-serif';
  const line = world.commentaryTimer > 0
    ? world.commentary
    : 'Senja in orange, Rimba in green — E through-ball, F slide tackle.';
  ctx.fillText(line, x + 56, y + h / 2 + 0.5);
}

function drawOverlay(ctx, world) {
  const cx = CONFIG.canvasWidth / 2;
  const cy = CONFIG.canvasHeight / 2 - 20;
  if (world.phase === 'kickoff' && world.message) {
    ctx.fillStyle = 'rgba(6,26,14,0.62)';
    roundRect(ctx, cx - 300, cy - 72, 600, 144, 16);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SENJA STRIKERS', cx, cy - 38);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = CONFIG.colors.accent;
    ctx.fillText(world.message + '  •  WASD move, click pass, Space shoot', cx, cy + 2);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(
      'E through-ball  •  F slide tackle  •  Shift sprint  •  Q switch',
      cx,
      cy + 30,
    );
    ctx.fillStyle = CONFIG.colors.accent;
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(
      `Difficulty: ${difficultyOf(world).name}  —  press 1 Santai · 2 Normal · 3 Sengit`,
      cx,
      cy + 56,
    );
  } else if (world.phase === 'goal') {
    ctx.fillStyle = 'rgba(6,26,14,0.6)';
    roundRect(ctx, cx - 280, cy - 60, 560, 120, 18);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 56px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GOAL!', cx, cy - 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    const scorerLine = world.lastScorer
      ? `${world.lastScorer.num} ${world.lastScorer.name} scores for ${CONFIG.teams[world.goalTeam].name}!`
      : `${CONFIG.teams[world.goalTeam].name} score!`;
    ctx.fillText(
      `${scorerLine}   ${world.score[0]} – ${world.score[1]}`,
      cx,
      cy + 30,
    );
  } else if (world.phase === 'fulltime') {
    const winner = world.score[0] === world.score[1]
      ? 'It ends level — a draw under the lights.'
      : `${CONFIG.teams[world.score[0] > world.score[1] ? 0 : 1].name} win it!`;
    ctx.fillStyle = 'rgba(6,26,14,0.78)';
    roundRect(ctx, cx - 320, cy - 118, 640, 246, 18);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 50px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FULL TIME', cx, cy - 82);
    ctx.font = 'bold 30px sans-serif';
    ctx.fillStyle = CONFIG.colors.accent;
    ctx.fillText(
      `Senja FC ${world.score[0]} – ${world.score[1]} Rimba FC`,
      cx,
      cy - 38,
    );
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(winner, cx, cy - 8);
    // Match stats table: the story of the game in five rows.
    const poss = possessionPct(world);
    const s = world.stats;
    const rows = [
      ['Possession', `${poss[0]}%`, `${poss[1]}%`],
      ['Shots (on target)', `${s.shots[0]} (${s.onTarget[0]})`, `${s.shots[1]} (${s.onTarget[1]})`],
      ['Passes', String(s.passes[0]), String(s.passes[1])],
      ['Tackles won', String(s.tackles[0]), String(s.tackles[1])],
      ['Saves', String(s.saves[0]), String(s.saves[1])],
    ];
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = CONFIG.teams[0].shirt;
    ctx.textAlign = 'right';
    ctx.fillText('SENJA', cx - 120, cy + 24);
    ctx.fillStyle = CONFIG.teams[1].shirt;
    ctx.textAlign = 'left';
    ctx.fillText('RIMBA', cx + 120, cy + 24);
    rows.forEach((row, i) => {
      const ry = cy + 48 + i * 20;
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(row[0], cx, ry);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(row[1], cx - 120, ry);
      ctx.textAlign = 'left';
      ctx.fillText(row[2], cx + 120, ry);
    });
  } else if (world.paused) {
    ctx.fillStyle = 'rgba(6,26,14,0.6)';
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Paused — press P to resume', cx, cy);
  } else if (world.phase === 'dead' && world.message) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(world.message, cx, 84);
  }
}

function drawHint(ctx, world) {
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '14px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const carrier = world.carrier;
  const hint = carrier && carrier.team === 0
    ? 'WASD move  •  Click / X pass  •  E through-ball  •  Space shoot (aim with mouse)  •  Shift sprint  •  Q switch  •  R restart'
    : 'WASD move  •  F slide tackle  •  E through-ball  •  Space shoot  •  Shift sprint  •  Q switch  •  1/2/3 difficulty  •  R restart  •  P pause';
  ctx.fillText(hint, CONFIG.canvasWidth / 2, CONFIG.canvasHeight - 10);
}

// view: { aim: {x, y} | null, charging: boolean, chargePower: number }
export function draw(ctx, world, view) {
  ctx.fillStyle = CONFIG.colors.page;
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  drawCrowd(ctx, world);
  drawPitch(ctx);
  drawGoals(ctx);
  if (view && view.charging) drawAim(ctx, world, view.aim);
  // Players sorted so lower ones draw on top.
  const ordered = world.players.slice().sort((a, b) => a.y - b.y);
  for (const p of ordered) drawPlayer(ctx, world, p);
  drawBall(ctx, world);
  drawScoreboard(ctx, world);
  drawStatsStrip(ctx, world);
  drawMinimap(ctx, world);
  drawDifficultyBadge(ctx, world);
  drawCommentary(ctx, world);
  // Shot-charge meter near the ball while aiming.
  if (view && view.charging && world.carrier && world.carrier.team === 0) {
    const w = 90;
    const bx = clamp(world.ball.x - w / 2, 90, CONFIG.canvasWidth - 90 - w);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    roundRect(ctx, bx, world.ball.y - 58, w, 10, 5);
    ctx.fill();
    ctx.fillStyle = CONFIG.colors.accent;
    roundRect(ctx, bx + 1, world.ball.y - 57, (w - 2) * view.chargePower, 8, 4);
    ctx.fill();
  }
  drawOverlay(ctx, world);
  drawHint(ctx, world);
}
