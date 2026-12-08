#!/usr/bin/env node
/**
 * Scan des licences de toutes les dépendances installées (lu depuis package-lock.json, champ `license`).
 * Sortie : evidence/runs/licenses.json. Échec si une licence copyleft forte ou absente est détectée
 * dans les dépendances de PRODUCTION (les outils de dev sont listés mais n'échouent pas).
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const byLicense = {};
const flagged = [];
const STRONG = /(^|[^L])GPL|AGPL|SSPL|BUSL|Commons-Clause/i;
for (const [path, p] of Object.entries(lock.packages ?? {})) {
  if (!path.startsWith('node_modules/') && !path.includes('/node_modules/')) continue;
  if (p.link) continue;
  const name = path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
  const lic = typeof p.license === 'string' ? p.license : 'NON_DÉCLARÉE';
  (byLicense[lic] ??= []).push(`${name}@${p.version}`);
  if (!p.dev && (STRONG.test(lic) || lic === 'NON_DÉCLARÉE')) flagged.push({ name, version: p.version, license: lic });
}
const summary = Object.fromEntries(Object.entries(byLicense).sort((a, b) => b[1].length - a[1].length).map(([k, v]) => [k, v.length]));
mkdirSync('evidence/runs', { recursive: true });
writeFileSync('evidence/runs/licenses.json', JSON.stringify({ summary, productionFlagged: flagged, packages: byLicense }, null, 2) + '\n');
console.log(JSON.stringify({ summary, productionFlagged: flagged }, null, 2));
process.exit(flagged.length ? 1 : 0);
