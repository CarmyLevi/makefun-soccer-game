// Senja Strikers — hand-in program (Node 22, standard library only).
//
// The entry is the game/ folder beside this file: plain static files a desktop
// browser plays offline (game/index.html plus its ES modules, no network).
// This program copies game/ and screenshots/ into the output directory and
// writes dossier.json there with buildDossier from the vendored make.fun
// library, exactly as the grader will rebuild it.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, mirrored so a local run refuses what the grader refuses:
// at most 4 screenshots of 256 KiB, at most 993 entries in game/, 48 MiB of
// game files, no path under game/ over 1000 bytes, dossier text capped.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  // Fail fast, with a readable reason, when a screenshot the manifest names
  // is missing or over the byte cap: without this the copy below would hand
  // in a broken set and the grader would refuse it with a cryptic error.
  const manifest = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8')) as
    { name: string; query: string }[];
  if (manifest.length < 3 || manifest.length > caps.screenshots.max) {
    throw new Error(`shots.json must name 3-${caps.screenshots.max} screenshots, got ${manifest.length}`);
  }
  for (const shot of manifest) {
    const file = join(here, 'screenshots', shot.name);
    if (!existsSync(file)) throw new Error(`screenshot missing: screenshots/${shot.name} (query ${shot.query})`);
    const bytes = statSync(file).size;
    if (bytes > caps.screenshots.max_bytes) {
      throw new Error(`screenshot too big: screenshots/${shot.name} is ${bytes} bytes, cap ${caps.screenshots.max_bytes}`);
    }
  }
  // Same fail-fast guard for the game itself: refuse a hand-in whose
  // game/ would already break the caps the grader enforces.
  let gameFiles = 0;
  let gameBytes = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, entry.name);
      if (entry.isDirectory()) walk(p);
      else {
        gameFiles += 1;
        gameBytes += statSync(p).size;
        if (Buffer.byteLength(entry.name, 'utf8') > 1000) throw new Error(`game path too long: ${p}`);
      }
    }
  };
  walk(join(here, 'game'));
  if (gameFiles > caps.game_max_files) throw new Error(`game/ has ${gameFiles} files, cap ${caps.game_max_files}`);
  if (gameBytes > caps.game_max_bytes) throw new Error(`game/ is ${gameBytes} bytes, cap ${caps.game_max_bytes}`);
  mkdirSync(outDir, { recursive: true });
  cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  const shots = join(here, 'screenshots');
  if (existsSync(shots)) cpSync(shots, join(outDir, 'screenshots'), { recursive: true });
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
}

try {
  handIn();
  console.log('Senja Strikers handed in: game/, screenshots/ and dossier.json written to ' + outDir + '.');
} catch (err) {
  console.error(`main.ts: no dossier.json written: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
}
