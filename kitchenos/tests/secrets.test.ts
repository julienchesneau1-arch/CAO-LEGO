/**
 * [T31] Aucun secret dans le dépôt ni dans les journaux de preuve.
 * Balayage du contenu (motifs de clés connues + clés privées), hors dépendances et artefacts de build.
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const SKIP_DIRS = new Set(['node_modules', '.next', 'out', 'test-results', 'playwright-report', '.git']);
const SKIP_EXT = /\.(png|jpe?g|webp|pdf|ico|woff2?)$/i;

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return SKIP_DIRS.has(n) ? [] : walk(p);
    return SKIP_EXT.test(n) || n === 'package-lock.json' ? [] : [p];
  });

const PATTERNS: [string, RegExp][] = [
  ['clé privée PEM', /-----BEGIN (RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/],
  ['clé AWS', /\bAKIA[0-9A-Z]{16}\b/],
  ['jeton GitHub', /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ['clé Anthropic', /\bsk-ant-[A-Za-z0-9_-]{20,}/],
  ['clé OpenAI', /\bsk-(proj-)?[A-Za-z0-9]{32,}\b/],
  ['jeton Slack', /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ['clé Stripe', /\b[rs]k_(live|test)_[A-Za-z0-9]{16,}\b/],
  ['JWT', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ['clé Supabase service', /service_role/i],
  ['affectation de secret', /\b(api[_-]?key|secret|password|passwd|token)\s*[:=]\s*['"][^'"\s]{12,}['"]/i],
];

describe('Secrets', () => {
  it('[T31] aucun motif de secret dans les sources, la documentation et les preuves', () => {
    const hits: string[] = [];
    for (const f of walk(ROOT)) {
      if (f.endsWith('tests/secrets.test.ts')) continue; // ce fichier contient les motifs eux-mêmes
      const src = readFileSync(f, 'utf8');
      for (const [name, re] of PATTERNS) if (re.test(src)) hits.push(`${relative(ROOT, f)} : ${name}`);
    }
    expect(hits).toEqual([]);
  });

  it('[T31c] contrôle du détecteur : chaque motif reconnaît un échantillon synthétique construit à l’exécution', () => {
    const samples: Record<string, string> = {
      'clé privée PEM': ['-----BEGIN', 'PRIVATE KEY-----'].join(' '),
      'clé AWS': 'AKIA' + 'Q'.repeat(16),
      'jeton GitHub': 'ghp_' + 'a'.repeat(36),
      'clé Anthropic': 'sk-' + 'ant-' + 'b'.repeat(24),
      'clé OpenAI': 'sk-' + 'c'.repeat(40),
      'jeton Slack': 'xox' + 'b-' + '1'.repeat(12),
      'clé Stripe': 'sk_' + 'live_' + 'd'.repeat(20),
      JWT: ['eyJ' + 'e'.repeat(12), 'eyJ' + 'f'.repeat(12), 'g'.repeat(12)].join('.'),
      'clé Supabase service': 'service' + '_role',
      'affectation de secret': 'api_key = "' + 'h'.repeat(16) + '"',
    };
    for (const [name, re] of PATTERNS) expect(re.test(samples[name]!), name).toBe(true);
  });

  it('[T31b] aucun fichier d’environnement versionnable (.env*) dans l’arborescence', () => {
    expect(walk(ROOT).filter((f) => /(^|\/)\.env(\.|$)/.test(f)).map((f) => relative(ROOT, f))).toEqual([]);
  });
});
