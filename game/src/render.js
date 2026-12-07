// Senja Strikers — canvas drawing.
// Pitch, goals, kits, ball and shadow, a crowd that jumps when a goal
// goes in, the scoreboard, and the kick-off / goal / full-time screens.

import { CONFIG, goalMouthRange, clamp } from './config.js';
import { makeRng } from './random.js';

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

function drawOverlay(ctx, world) {
  const cx = CONFIG.canvasWidth / 2;
  const cy = CONFIG.canvasHeight / 2 - 20;
  if (world.phase === 'kickoff' && world.message) {
    ctx.fillStyle = 'rgba(6,26,14,0.55)';
    roundRect(ctx, cx - 260, cy - 52, 520, 104, 16);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SENJA STRIKERS', cx, cy - 14);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = CONFIG.colors.accent;
    ctx.fillText(world.message + '  •  WASD move, click pass, Space shoot', cx, cy + 24);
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
    ctx.fillText(
      `${CONFIG.teams[world.goalTeam].name}  ${world.score[0]} – ${world.score[1]}`,
      cx,
      cy + 30,
    );
  } else if (world.phase === 'fulltime') {
    const winner = world.score[0] === world.score[1]
      ? 'It ends level — a draw under the lights.'
      : `${CONFIG.teams[world.score[0] > world.score[1] ? 0 : 1].name} win it!`;
    ctx.fillStyle = 'rgba(6,26,14,0.72)';
    roundRect(ctx, cx - 300, cy - 70, 600, 150, 18);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FULL TIME', cx, cy - 26);
    ctx.font = 'bold 30px sans-serif';
    ctx.fillStyle = CONFIG.colors.accent;
    ctx.fillText(
      `Senja FC ${world.score[0]} – ${world.score[1]} Rimba FC`,
      cx,
      cy + 20,
    );
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(winner, cx, cy + 52);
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
    ? 'WASD move  •  Click / X pass  •  Space or right-click shoot (aim with mouse)  •  Shift sprint  •  Q switch  •  R restart  •  P pause'
    : 'WASD move  •  Click / X pass  •  Space or right-click shoot  •  Shift sprint  •  Q switch  •  R restart  •  P pause';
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
