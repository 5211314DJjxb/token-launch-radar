// Token Radar's entrypoint: snapshot in, ranked board and dashboard out.
//
// It reads the sealed snapshot, scores every protocol with the radar-2 model in
// lib/model.ts, and writes the whole entry to the output directory: the ranked
// board, the dashboard's data, the dashboard and its screenshots, and the
// dossier the judge reads. Run it from the repository root:
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
//
// --input names the snapshot; without it the snapshot is taken from
// ../input/snapshot.json beside the repository. MAKEFUN_OUTPUT_DIR names the
// output directory; without it the output goes to out/.

import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

/** The value of --input on the command line, in either --input path or --input=path form. */
function inputFlag(argv: string[]): string | null {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '--input' && i + 1 < argv.length) return argv[i + 1]!;
    if (arg.startsWith('--input=')) return arg.slice('--input='.length);
  }
  return null;
}

const repoRoot = dirname(fileURLToPath(import.meta.url));
const givenInput = inputFlag(process.argv.slice(2));
const inputPath = givenInput === null ? join(repoRoot, '..', 'input', 'snapshot.json') : resolve(givenInput);
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? 'out');

const snapshot = parseSnapshot(readFileSync(inputPath, 'utf8'));
const { board, radar } = buildRadar(snapshot);

const issue = boardIssue(board, snapshot);
if (issue !== null) throw new Error(`the board fails the gate: ${issue}`);

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, 'board.json'), `${JSON.stringify({ rows: board })}\n`, 'utf8');
writeFileSync(join(outputDir, 'data.js'), dataScript(radar), 'utf8');
cpSync(join(repoRoot, 'dashboard'), join(outputDir, 'dashboard'), { recursive: true });
cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, { text_max_bytes: 65536 }));

console.log(
  `${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ` +
    `${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside)`,
);
