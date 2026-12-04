// Starfall Survey — the hand-in program (Node 22+, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request). This program copies game/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json, the summary
// the judge reads, with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Before it copies anything, preflight() checks the entry is complete:
// game/index.html exists, screenshots/ holds 3 or 4 PNG/JPEGs, and the
// vendored library is present. A missing piece fails loudly with its name,
// instead of handing in a broken entry.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Fail with a named error when the entry is missing a piece it must ship. */
function preflight() {
  const missing: string[] = [];
  const index = join(here, 'game', 'index.html');
  if (!existsSync(index)) missing.push('game/index.html is missing (the page a browser opens)');
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir) || !statSync(shotsDir).isDirectory()) {
    missing.push('screenshots/ is missing (it holds 3 or 4 PNG or JPEG screenshots)');
  } else {
    const shots = readdirSync(shotsDir)
      .filter((name) => !name.startsWith('.'))
      .filter((name) => /\.(png|jpe?g)$/i.test(name));
    if (shots.length < 3 || shots.length > 4) {
      missing.push(`screenshots/ holds ${shots.length} PNG/JPEG images, needs 3 or 4`);
    }
    for (const name of shots) {
      if (statSync(join(shotsDir, name)).size > DOSSIER_MAX_BYTES) {
        missing.push(`screenshots/${name} is over the 256 KiB cap`);
      }
    }
  }
  if (!existsSync(join(here, 'vendor', 'makefun-game.ts'))) {
    missing.push('vendor/makefun-game.ts is missing (the kit library, unchanged)');
  }
  if (missing.length > 0) {
    throw new Error(`Starfall Survey preflight failed:\n  - ${missing.join('\n  - ')}`);
  }
}

preflight();

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files, in
// all, or a path under game/ over 1000 bytes).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: DOSSIER_MAX_BYTES },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`Starfall Survey handed in: ${out}/dossier.json written.`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
