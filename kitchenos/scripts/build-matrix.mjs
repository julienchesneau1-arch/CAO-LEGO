#!/usr/bin/env node
/**
 * Génère la matrice de tests UNIQUEMENT à partir des rapports d'exécution réels :
 *   evidence/runs/vitest.json + evidence/runs/playwright.json  (+ docs/requirements.csv pour les exigences)
 * Sorties : docs/TEST_MATRIX.md, evidence/runs/matrix.csv.
 * Règles : PASS si tous les tests portant l'ID sont passés ; FAIL si au moins un échoue ;
 * sinon la disposition déclarée (NOT_RUN / BLOCKED) avec son motif. Aucun résultat n'est saisi à la main.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const VITEST = 'evidence/runs/vitest.json';
const PW = 'evidence/runs/playwright.json';
for (const f of [VITEST, PW]) if (!existsSync(f)) { console.error(`Rapport manquant : ${f} (lancer npm run verify)`); process.exit(2); }

const ID_RE = /\[((?:T\d+[a-z]?)|(?:A\d+)|(?:M0\d-\d+)|(?:L1-[A-Z]+-\d+[a-z]?))\]/g;
/** @type {Map<string, {title:string, file:string, status:string, runner:string}[]>} */
const byId = new Map();
const push = (title, file, status, runner) => {
  for (const m of title.matchAll(ID_RE)) {
    const id = m[1];
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push({ title, file, status, runner });
  }
};

const vitest = JSON.parse(readFileSync(VITEST, 'utf8'));
for (const file of vitest.testResults) {
  const rel = file.name.replace(`${process.cwd()}/`, '');
  for (const a of file.assertionResults) push(a.title, rel, a.status === 'passed' ? 'PASS' : a.status === 'failed' ? 'FAIL' : 'NOT_RUN', 'vitest');
}
const pw = JSON.parse(readFileSync(PW, 'utf8'));
const walk = (suite, file) => {
  const f = suite.file ?? file;
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests ?? []) {
      const last = t.results?.[t.results.length - 1];
      const st = last?.status === 'passed' ? 'PASS' : last?.status === 'skipped' || !last ? 'NOT_RUN' : 'FAIL';
      push(spec.title, `apps/web/e2e/${f}`, st, `playwright:${t.projectName}`);
    }
  }
  for (const s of suite.suites ?? []) walk(s, f);
};
for (const s of pw.suites) walk(s, s.file);

const rows = readFileSync('docs/requirements.csv', 'utf8').trim().split('\n').slice(1).map((l) => {
  const [id, source, lot, exigence, statut, proprietaire, disposition, motif] = l.split(';');
  return { id, source, lot, exigence, statut, proprietaire, disposition, motif };
});
const known = new Set(rows.map((r) => r.id));
// Exigences techniques dérivées (L1-*) : ajoutées depuis les tests eux-mêmes.
for (const id of [...byId.keys()].filter((k) => !known.has(k) && !/^T\d+[a-z]$/.test(k)).sort()) {
  rows.push({ id, source: 'CTO (dérivée L1)', lot: 'L1', exigence: byId.get(id)[0].title.replace(ID_RE, '').trim(), statut: 'HYPOTHESIS', proprietaire: 'CTO', disposition: '', motif: '' });
}
// Sous-identifiants (T31b, T31c…) rattachés à leur parent.
for (const [k, v] of byId) {
  const parent = k.match(/^(T\d+)[a-z]$/)?.[1];
  if (parent && known.has(parent)) (byId.get(parent) ?? byId.set(parent, []).get(parent)).push(...v);
}

const out = rows.map((r) => {
  const tests = byId.get(r.id) ?? [];
  let result;
  if (tests.length) result = tests.some((t) => t.status === 'FAIL') ? 'FAIL' : tests.every((t) => t.status === 'PASS') ? 'PASS' : 'NOT_RUN';
  else result = r.disposition || 'NOT_RUN';
  const preuve = tests.length ? [...new Set(tests.map((t) => `${t.file} (${t.runner})`))].join(' + ') : '';
  return { ...r, result, preuve, nTests: tests.length };
});

const count = (s) => out.filter((r) => r.result === s).length;
const totals = { PASS: count('PASS'), FAIL: count('FAIL'), NOT_RUN: count('NOT_RUN'), BLOCKED: count('BLOCKED') };
const ran = {
  vitest: { total: vitest.numTotalTests, passed: vitest.numPassedTests, failed: vitest.numFailedTests, start: new Date(vitest.startTime).toISOString() },
  playwright: { expected: pw.stats.expected, unexpected: pw.stats.unexpected, skipped: pw.stats.skipped, start: pw.stats.startTime },
};

const esc = (s) => String(s ?? '').replace(/\|/g, '\\|');
const md = [
  '# Matrice de tests — KitchenOS L1',
  '',
  '> Fichier GÉNÉRÉ par `node scripts/build-matrix.mjs` à partir de `evidence/runs/vitest.json` et `evidence/runs/playwright.json`. Ne pas éditer à la main.',
  '> Un test non exécuté = NOT_RUN. BLOCKED = dépendance externe non autorisée. Aucun pourcentage d’avancement.',
  '',
  `Exécution vitest : ${ran.vitest.passed}/${ran.vitest.total} passés, ${ran.vitest.failed} échec(s) — ${ran.vitest.start}.`,
  `Exécution Playwright : ${ran.playwright.expected} passés, ${ran.playwright.unexpected} échec(s), ${ran.playwright.skipped} ignoré(s) — ${ran.playwright.start}.`,
  '',
  `Exigences : ${out.length} — PASS ${totals.PASS} · FAIL ${totals.FAIL} · NOT_RUN ${totals.NOT_RUN} · BLOCKED ${totals.BLOCKED}.`,
  '',
  '| ID | Source | Lot | Exigence | Statut exigence | Propriétaire | Résultat | Tests | Preuve | Note |',
  '|---|---|---|---|---|---|---|---|---|---|',
  ...out.map((r) => `| ${r.id} | ${esc(r.source)} | ${r.lot} | ${esc(r.exigence)} | ${r.statut} | ${esc(r.proprietaire)} | **${r.result}** | ${r.nTests} | ${esc(r.preuve)} | ${esc(r.motif)} |`),
  '',
].join('\n');
writeFileSync('docs/TEST_MATRIX.md', md);
writeFileSync('evidence/runs/matrix.csv', ['id;source;lot;statut_exigence;proprietaire;resultat;nb_tests;preuve;note',
  ...out.map((r) => [r.id, r.source, r.lot, r.statut, r.proprietaire, r.result, r.nTests, r.preuve, r.motif].join(';'))].join('\n') + '\n');
console.log(JSON.stringify({ requirements: out.length, ...totals, runs: ran }, null, 2));
if (totals.FAIL > 0) process.exit(1);
