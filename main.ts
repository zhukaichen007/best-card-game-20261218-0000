// main.ts — hands Tide & Ember in: copies game/ and screenshots/ from
// this repository to the output directory and writes dossier.json there
// with the kit's buildDossier. MAKEFUN_OUTPUT_DIR stands in for /output
// outside the grader. Both runs write byte-identical output.
//
// Grader safety: the output directory itself is never removed or
// chmodded (in the grader it is a root-owned mount and this program
// runs as nobody); only its contents are cleared and re-created, with
// files 0644 and directories 0755.

import {
  chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync,
  rmSync, statSync, writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// clearContents(dir) -> empty a directory without touching the dir itself.
function clearContents(dir: string): void {
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

// copyTree(src, dst) -> recursive copy with fixed modes, sorted entries
// so the two grader runs walk the tree in the same order.
function copyTree(src: string, dst: string): void {
  mkdirSync(dst, { recursive: true });
  chmodSync(dst, 0o755);
  for (const name of readdirSync(src).sort()) {
    const from = join(src, name);
    const to = join(dst, name);
    if (statSync(from).isDirectory()) {
      copyTree(from, to);
    } else {
      copyFileSync(from, to);
      chmodSync(to, 0o644);
    }
  }
}

if (outDir === repoDir) throw new Error('output directory must not be the repository itself');
mkdirSync(outDir, { recursive: true });
clearContents(outDir);

for (const part of ['game', 'screenshots']) {
  const src = join(repoDir, part);
  if (!existsSync(src)) throw new Error(`missing ${part}/ in repository`);
  copyTree(src, join(outDir, part));
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
chmodSync(join(outDir, 'dossier.json'), 0o644);

console.log(`tide-and-ember: wrote game/, screenshots/ and dossier.json (${dossier.length} bytes) to ${outDir}`);
