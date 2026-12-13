// Fogbound Light hand-in program (Node 22+, standard library only).
//
// The game itself is the static site under game/ — open game/index.html in a
// desktop browser and it plays offline. This program is what the grader
// runs: it copies game/ and screenshots/ next to itself into /output and
// writes /output/dossier.json with the vendored make.fun library, which is
// the summary the judge reads. Outside the grader, point MAKEFUN_OUTPUT_DIR
// somewhere writable to try it locally:
//
//   MAKEFUN_OUTPUT_DIR=/tmp/tactics-out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Fail loudly before copying anything if the entry is incomplete — a clear
// error beats handing in half a game.
for (const required of ['game/index.html', 'game/src/main.js', 'screenshots']) {
  if (!existsSync(join(here, required))) {
    console.error(`main.ts: missing ${required} beside main.ts — entry is incomplete`);
    process.exit(1);
  }
}

// The dossier carries 3-4 screenshots, each at most 256 KiB; check here so
// a stray oversized render fails with its name instead of at the grader.
const shots = readdirSync(join(here, 'screenshots'))
  .filter((name) => /\.(png|jpe?g)$/i.test(name));
if (shots.length < 3 || shots.length > 4) {
  console.error(`main.ts: screenshots/ holds ${shots.length} images, want 3-4`);
  process.exit(1);
}
for (const name of shots) {
  const bytes = statSync(join(here, 'screenshots', name)).size;
  if (bytes > 262144) {
    console.error(`main.ts: screenshots/${name} is ${bytes} bytes, over the 256 KiB cap`);
    process.exit(1);
  }
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(out, 'dossier.json'), dossier);

const kib = (statSync(join(out, 'dossier.json')).size / 1024).toFixed(1);
console.log(`Fogbound Light handed in: game, ${shots.length} screenshots and dossier.json (${kib} KiB)`);
