#!/usr/bin/env node
/**
 * Vérification reproductible de bout en bout. Chaque étape écrit son journal brut dans evidence/runs/.
 * Aucune étape ne contacte de service tiers hors registre npm (npm audit) ; télémétrie Next désactivée.
 * Usage : npm ci && npm run verify
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';

const RUNS = 'evidence/runs';
mkdirSync(RUNS, { recursive: true });
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1', CI: '1', FORCE_COLOR: '0' };

const steps = [
  ['typecheck', 'npm', ['run', 'typecheck']],
  ['unit', 'npx', ['vitest', 'run', '--reporter=default', '--reporter=json', `--outputFile.json=${RUNS}/vitest.json`]],
  ['fixture-passports', 'npx', ['vitest', 'run', '--config', 'scripts/vitest.scripts.config.ts']],
  ['build-web', 'npm', ['run', 'build', '-w', '@kitchenos/web']],
  ['e2e', 'npx', ['playwright', 'test', '--trace', 'off']],
  ['matrix', 'node', ['scripts/build-matrix.mjs']],
  ['npm-audit', 'npm', ['audit', '--json']],
  ['licenses', 'node', ['scripts/license-scan.mjs']],
];

const summary = [];
let failed = false;
for (const [name, cmd, args] of steps) {
  const t0 = Date.now();
  const r = spawnSync(cmd, args, { env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const ms = Date.now() - t0;
  const log = `$ ${cmd} ${args.join(' ')}\n# exit=${r.status} durée=${ms} ms\n\n${r.stdout ?? ''}\n${r.stderr ?? ''}`;
  writeFileSync(`${RUNS}/${name}.log`, log);
  summary.push({ step: name, command: `${cmd} ${args.join(' ')}`, exit: r.status, ms });
  console.log(`${r.status === 0 ? 'OK  ' : 'FAIL'} ${name} (${ms} ms) → ${RUNS}/${name}.log`);
  if (r.status !== 0) failed = true;
}

let browser = 'inconnu';
try {
  const { chromium } = await import('@playwright/test');
  const b = await chromium.launch();
  browser = `chromium ${b.version()} (headless)`;
  await b.close();
} catch (e) {
  browser = `non déterminé : ${e instanceof Error ? e.message : String(e)}`;
}
const cpus = os.cpus();
writeFileSync(`${RUNS}/environment.json`, JSON.stringify({
  note: 'Conteneur cloud éphémère — ce n’est PAS le desktop de référence du PRD §9.',
  at: new Date().toISOString(),
  node: process.version,
  platform: `${os.type()} ${os.release()} ${os.arch()}`,
  cpu: `${cpus[0]?.model ?? 'inconnu'} × ${cpus.length}`,
  memoryGiB: Number((os.totalmem() / 2 ** 30).toFixed(1)),
  browser,
  steps: summary,
}, null, 2) + '\n');
console.log(failed ? 'Vérification : ÉCHEC (voir journaux).' : 'Vérification : toutes les étapes ont réussi.');
process.exit(failed ? 1 : 0);
