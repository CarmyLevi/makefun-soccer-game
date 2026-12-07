# Senja Strikers

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/CarmyLevi/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/CarmyLevi/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A 5-a-side soccer game that runs in a desktop browser from its own files — no
network, no build step. Senja FC (orange) vs Rimba FC (green), two minutes on
the clock, most goals wins.

## Play

Open `game/index.html` from any static server (`node serve.ts`, then
http://localhost:8080), or just open the file in Chrome.

- **Move** — WASD / arrow keys. The yellow ring is the player you control;
  control switches automatically to whoever is nearest the ball.
- **Pass** — click or X. The ball goes to the best-placed teammate.
- **Shoot** — Space or right-click. Aim with the mouse; shots rise and dip.
- **Sprint** — hold Shift. Sprinting drains stamina (the arc around a tired
  player); ease off to recover.
- **Switch player** — Q. **Restart** — R. **Pause** — P.

## What is in the game

- A full match: kickoff, throw-ins, goal kicks, goal celebrations with a
  jumping crowd, and a full-time screen with the result.
- Depth: passing lanes, pressing defenders, a goalkeeper who tracks the ball
  and dives at fast shots, stamina that punishes endless sprinting, and
  charged shots aimed at the far post.
- Feel: the ball has weight (friction, bounce off the woodwork line, a shadow
  that stays on the grass while a shot rises), the crowd reacts to goals, and
  synthesized WebAudio gives kicks, whistles and cheers — no audio files.
- Original art, names and sounds throughout; nothing copied from any
  commercial game.

## Files

- `game/src/config.js` — every tuning number and the pitch layout.
- `game/src/world.js` — match state, ball physics, goals, restarts, stamina.
- `game/src/ai.js` — teammates, pressing, goalkeeper, shooting and passing.
- `game/src/input.js` — keyboard and mouse.
- `game/src/render.js` — pitch, crowd, players, ball, scoreboard and screens.
- `game/src/audio.js` — synthesized sounds (WebAudio, no files).
- `game/src/shots.js` — deterministic staged scenes for the screenshots.
- `game/src/main.js` — the loop and wiring.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the kit's vendored library.

## Screenshots

`screenshots/` holds four frames of the game itself, staged deterministically
(`?shot=start|play|goal|end&seed=1`): title, open play, a goal celebration,
and full time.
