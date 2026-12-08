/**
 * Garde-fous d'architecture (ADR-001) : le noyau géométrique n'importe rien ; aucun paquet métier
 * n'importe React/Next ; aucun appel réseau ni LLM dans les paquets ; aucun champ prix dans le modèle.
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });
const imports = (src: string) => [...src.matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1]!);
const pkgSrc = (name: string) => files(join(ROOT, 'packages', name, 'src'));

describe('Architecture', () => {
  it('[L1-ARCH-01] le noyau géométrique n’importe aucun module (zéro dépendance)', () => {
    for (const f of pkgSrc('geometry')) {
      const ext = imports(readFileSync(f, 'utf8')).filter((s) => !s.startsWith('.'));
      expect({ f, ext }).toEqual({ f, ext: [] });
    }
  });

  it('[L1-ARCH-02] aucun paquet métier n’importe React, Next ou un client réseau', () => {
    const forbidden = /^(react|react-dom|next)(\/|$)|^(axios|node-fetch|undici)$|@anthropic-ai|openai|@supabase/;
    for (const p of ['geometry', 'domain', 'rules', 'passport', 'fixtures']) {
      for (const f of pkgSrc(p)) {
        const src = readFileSync(f, 'utf8');
        expect(imports(src).filter((s) => forbidden.test(s)), f).toEqual([]);
        expect(/\bfetch\s*\(|XMLHttpRequest|WebSocket\s*\(/.test(src), `${f} : appel réseau`).toBe(false);
      }
    }
  });

  it('[L1-ARCH-03] l’application web n’appelle aucun service distant (fetch/XHR/WebSocket)', () => {
    const web = ['app', 'components', 'lib'].flatMap((d) => files(join(ROOT, 'apps/web', d))).filter((f) => !f.endsWith('.test.ts'));
    for (const f of web) expect(/\bfetch\s*\(|XMLHttpRequest|WebSocket\s*\(|sendBeacon/.test(readFileSync(f, 'utf8')), f).toBe(false);
  });

  it('[L1-ARCH-04] D01 : le modèle de domaine ne porte aucun champ de prix cuisine', () => {
    const model = readFileSync(join(ROOT, 'packages/domain/src/model.ts'), 'utf8');
    expect(model).not.toMatch(/\b(price|unitPrice|prix|tarif|quote|devis)\w*\s*[?]?:/i);
  });

  it('[L1-ARCH-05] aucun export nommé Winner tant que G0 n’est pas qualifié (code applicatif et paquets)', () => {
    const src = [...['app', 'components', 'lib'].flatMap((d) => files(join(ROOT, 'apps/web', d))),
      ...['geometry', 'domain', 'rules', 'passport', 'fixtures'].flatMap(pkgSrc)];
    expect(src.filter((f) => /winner/i.test(readFileSync(f, 'utf8')))).toEqual([]);
  });
});
