// Senja Strikers — everything the eye sees. One job: draw the world.
// Pitch, stands and crowd, players, ball with its shadow and rise, scoreboard,
// clock, banners and screens. It never changes the world, only reads it.
import { BALL, CANVAS, CROWD, GOAL, PITCH, PLAYER, TEAMS } from './config.js';
import { clamp, lerp, makeRng } from './random.js';

// Crowd dots, placed once per seed so every frame agrees.
const crowdCache = new Map();
function crowdDots(seed) {
  if (crowdCache.has(seed)) return crowdCache.get(seed);
  const rng = makeRng(seed * 7919 + 13);
  const dots = [];
  const palette = ['#fca5a5', '#fcd34d', '#93c5fd', '#f9a8d4', '#a7f3d0', '#e7e5e4', '#fdba74'];
  const zones = [
    { x0: 8, y0: 8, x1: CANVAS.width - 8, y1: PITCH.y - 14 },
    { x0: 8, y0: PITCH.y + PITCH.height + 14, x1: CANVAS.width - 8, y1: CANVAS.height - 8 },
    { x0: 8, y0: PITCH.y, x1: PITCH.x - 14, y1: PITCH.y + PITCH.height },
    { x0: PITCH.x + PITCH.width + 14, y0: PITCH.y, x1: CANVAS.width - 8, y1: PITCH.y + PITCH.height },
  ];
  for (const z of zones) {
    for (let y = z.y0 + 8; y < z.y1 - 4; y += CROWD.gap) {
      for (let x = z.x0 + 8; x < z.x1 - 4; x += CROWD.gap) {
        dots.push({
          x: x + (rng() - 0.5) * CROWD.jitter * 2,
          y: y + (rng() - 0.5) * CROWD.jitter * 2,
          r: 3 + rng() * 2.2,
          color: palette[Math.floor(rng() * palette.length)],
          phase: rng() * Math.PI * 2,
        });
      }
    }
  }
  crowdCache.set(seed, dots);
  return dots;
}

function drawPitch(ctx, time) {
  const { x, y, width: w, height: h } = PITCH;
  // Mowed stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#17803d' : '#146c34';
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes, h);
  }
  // Surround.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? x : x + w - 150, y + h / 2 - 130, 150, 260);
    ctx.strokeRect(side === 0 ? x : x + w - 62, y + h / 2 - 76, 62, 152);
    ctx.beginPath();
    ctx.arc(bx + dir * 118, y + h / 2, 54, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(bx + dir * 108, y + h / 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cy of [y, y + h]) {
      ctx.beginPath();
      ctx.arc(bx, cy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Goals with nets.
  const cy = y + h / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x - GOAL.depth : x + w;
    const gy = cy - GOAL.mouth / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(gx, gy, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.strokeRect(gx, gy, GOAL.depth, GOAL.mouth);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    for (let i = 1; i < 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx, gy + (GOAL.mouth / 5) * i);
      ctx.lineTo(gx + GOAL.depth, gy + (GOAL.mouth / 5) * i);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(gx + (GOAL.depth / 4) * i, gy);
      ctx.lineTo(gx + (GOAL.depth / 4) * i, gy + GOAL.mouth);
      ctx.stroke();
    }
  }
  void time;
}

function drawCrowd(ctx, world, time) {
  const dots = crowdDots(world.seed);
  const excite = world.crowdExcite;
  for (const d of dots) {
    const jump = excite * Math.abs(Math.sin(time * 6 + d.phase)) * 7;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y - jump, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stand boards.
  ctx.fillStyle = 'rgba(2,20,10,0.55)';
  ctx.fillRect(8, PITCH.y - 12, CANVAS.width - 16, 4);
  ctx.fillRect(8, PITCH.y + PITCH.height + 8, CANVAS.width - 16, 4);
}

function drawPlayer(ctx, player, controlled, time) {
  const team = TEAMS[player.team];
  const isKeeper = player.role === 'keeper';
  const color = isKeeper ? team.keeper : team.color;
  const dark = isKeeper ? '#854d0e' : team.dark;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x + 2, player.y + 9, PLAYER.radius, PLAYER.radius * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (controlled) {
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 7 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - PLAYER.radius - 16);
    ctx.lineTo(player.x - 6, player.y - PLAYER.radius - 26);
    ctx.lineTo(player.x + 6, player.y - PLAYER.radius - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Body: kit circle, darker ring, number.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + Math.cos(player.face) * (PLAYER.radius + 3), player.y + Math.sin(player.face) * (PLAYER.radius + 3));
  ctx.stroke();
  // Stamina arc when tired.
  if (player.stamina < 40) {
    ctx.strokeStyle = player.stamina < 18 ? '#ef4444' : '#f59e0b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 3.5, -Math.PI / 2, -Math.PI / 2 + (player.stamina / 100) * Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.index + 1), player.x, player.y + 0.5);
}

function drawBall(ctx, world) {
  const ball = world.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  // Motion trail.
  if (speed > 260) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 26, ball.y - (ball.vy / speed) * 26);
    ctx.lineTo(ball.x, ball.y);
    ctx.stroke();
  }
  // Shadow stays on the ground; the ball rises above it on shots.
  const lift = ball.z;
  const scale = 1 + lift / 320;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 6, BALL.radius * (1 + lift / 500), BALL.radius * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  const bx = ball.x;
  const by = ball.y - lift * 0.55;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(bx, by, BALL.radius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(bx - 2.5, by - 2, 2.4, 0, Math.PI * 2);
  ctx.arc(bx + 3, by + 1.5, 2, 0, Math.PI * 2);
  ctx.arc(bx + 0.5, by + 3.5, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawScoreboard(ctx, world) {
  const w = 460;
  const h = 56;
  const x = (CANVAS.width - w) / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(2,20,10,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Home.
  ctx.fillStyle = TEAMS.home.color;
  ctx.fillRect(x + 14, y + 12, 14, 14);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SENJA FC', x + 36, y + 20);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(248,250,252,0.65)';
  ctx.fillText('HOME', x + 36, y + 40);
  // Away.
  ctx.fillStyle = TEAMS.away.color;
  ctx.fillRect(x + w - 28, y + 12, 14, 14);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('RIMBA FC', x + w - 36, y + 20);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(248,250,252,0.65)';
  ctx.fillText('AWAY', x + w - 36, y + 40);
  // Score and clock.
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${world.scoreHome}  :  ${world.scoreAway}`, CANVAS.width / 2, y + 20);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = world.clock <= 15 ? '#f87171' : '#fde68a';
  ctx.fillText(formatClock(world.clock), CANVAS.width / 2, y + 43);
}

function drawHint(ctx, text) {
  ctx.fillStyle = 'rgba(2,20,10,0.75)';
  ctx.beginPath();
  ctx.roundRect(8, CANVAS.height - 30, CANVAS.width - 16, 22, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(248,250,252,0.85)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, CANVAS.width / 2, CANVAS.height - 19);
}

function drawBanner(ctx, big, small, color) {
  const w = 560;
  const h = 118;
  const x = (CANVAS.width - w) / 2;
  const y = (CANVAS.height - h) / 2 - 40;
  ctx.fillStyle = 'rgba(2,20,10,0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(big, CANVAS.width / 2, y + 44);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(small, CANVAS.width / 2, y + 88);
}

function drawTitle(ctx, world, time) {
  ctx.fillStyle = 'rgba(2,20,10,0.62)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('SENJA STRIKERS', CANVAS.width / 2, 218);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('5-a-side soccer under the floodlights — Senja FC vs Rimba FC', CANVAS.width / 2, 268);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(248,250,252,0.85)';
  ctx.fillText('Move  WASD / Arrows      Pass  Click or X      Shoot  Space or Right-click', CANVAS.width / 2, 330);
  ctx.fillText('Sprint  Shift (drains stamina)      Switch player  Q      Restart  R', CANVAS.width / 2, 356);
  ctx.fillText('Two minutes on the clock. Most goals wins.', CANVAS.width / 2, 392);
  if (Math.sin(time * 3) > -0.2) {
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to kick off', CANVAS.width / 2, 452);
  }
  void world;
}

function drawOver(ctx, world) {
  ctx.fillStyle = 'rgba(2,20,10,0.55)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  const home = world.scoreHome;
  const away = world.scoreAway;
  const result = home > away ? 'SENJA FC WIN!' : away > home ? 'RIMBA FC WIN!' : 'IT’S A DRAW!';
  const color = home > away ? '#f97316' : away > home ? '#22c55e' : '#fde68a';
  drawBanner(ctx, 'FULL TIME', `${result}   ${home} - ${away}`, color);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press R to play again', CANVAS.width / 2, CANVAS.height / 2 + 62);
}

export function drawWorld(ctx, world, controlled, time) {
  ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.fillStyle = '#0b1f14';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  drawCrowd(ctx, world, time);
  drawPitch(ctx, time);
  // Players, keepers last so they draw over the line.
  const outfield = world.players.filter((p) => p.role !== 'keeper');
  const keepers = world.players.filter((p) => p.role === 'keeper');
  for (const p of [...outfield, ...keepers]) drawPlayer(ctx, p, p === controlled, time);
  drawBall(ctx, world);
  drawScoreboard(ctx, world);
  if (world.phase === 'title') drawTitle(ctx, world, time);
  else if (world.phase === 'goal') {
    const scorer = world.lastScorer === 'home' ? 'SENJA FC' : 'RIMBA FC';
    const color = world.lastScorer === 'home' ? '#f97316' : '#22c55e';
    drawBanner(ctx, 'GOOOL!', `${scorer} score — ${world.scoreHome} : ${world.scoreAway}`, color);
  } else if (world.phase === 'over') drawOver(ctx, world);
  else {
    const hint = world.ball.owner === controlled
      ? 'You have the ball — Click / X to pass, Space to shoot at the goal'
      : 'Chase the ball — the yellow ring is you. Click / X to pass, Space to shoot';
    drawHint(ctx, hint);
  }
}
