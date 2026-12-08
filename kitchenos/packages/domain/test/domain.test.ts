import { describe, expect, it } from 'vitest';
import {
  canonicalJson,
  contentChecksum,
  emptyRoom,
  InMemoryProjectStore,
  parseProjectContent,
  presetWalls,
  SCHEMA_VERSION,
  sha256Hex,
  unknownBudget,
} from '../src/index';
import type { ProjectContent } from '../src/index';

const AT = '2026-12-08T10:00:00.000Z';

function sample(): ProjectContent {
  const room = emptyRoom('room-1', 'Cuisine test', AT);
  return {
    schemaVersion: SCHEMA_VERSION,
    name: 'Projet test (fictif)',
    room: {
      ...room,
      walls: room.walls.map((w, i) => ({
        ...w,
        lengthMm: { kind: 'known', value: [4000, 3000, 4000, 3000][i]!, provenance: w.lengthMm.provenance },
      })),
    },
    budget: unknownBudget(AT),
  };
}

function makeStore() {
  let t = 0;
  let id = 0;
  return new InMemoryProjectStore(
    { now: () => new Date(Date.UTC(2026, 11, 8, 10, 0, t++)).toISOString() },
    { next: () => `p${++id}` },
  );
}

describe('canonique et empreintes', () => {
  it('[L1-DOM-01] JSON canonique indépendant de l’ordre des clés ; SHA-256 vecteur connu', async () => {
    expect(canonicalJson({ b: 1, a: { d: [1, 2], c: null } })).toBe('{"a":{"c":null,"d":[1,2]},"b":1}');
    expect(canonicalJson({ a: { c: null, d: [1, 2] }, b: 1 })).toBe(canonicalJson({ b: 1, a: { d: [1, 2], c: null } }));
    // FIPS 180-2, vecteur « abc »
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(() => canonicalJson({ x: Number.NaN })).toThrow();
  });

  it('[L1-DOM-02] la moindre modification change l’empreinte de contenu', async () => {
    const a = sample();
    const b = structuredClone(a) as { room: { walls: { lengthMm: { value: number } }[] } } & ProjectContent;
    b.room.walls[0]!.lengthMm.value = 4001;
    expect(await contentChecksum(a)).not.toBe(await contentChecksum(b));
  });
});

describe('validation (422)', () => {
  it('[L1-DOM-03] contenu valide accepté', () => {
    expect(parseProjectContent(sample())).toMatchObject({ ok: true });
  });

  it('[L1-DOM-04] inconnue portant une valeur, cote non entière, angle plat, mur fantôme → refus détaillé', () => {
    const bad = structuredClone(sample()) as unknown as Record<string, any>;
    bad.room.walls[0].lengthMm = { kind: 'unknown', unknownReason: 'not_measured', value: 0, provenance: bad.room.walls[0].lengthMm.provenance };
    bad.room.walls[1].lengthMm.value = 3000.5;
    bad.room.walls[2].interiorAngleDeg.value = 180;
    bad.room.openings.push({ id: 'o1', type: 'door', wallId: 'nope', offsetMm: bad.room.walls[3].lengthMm, widthMm: bad.room.walls[3].lengthMm, heightMm: bad.room.walls[3].lengthMm, sillHeightMm: bad.room.walls[3].lengthMm, swing: { kind: 'unknown', unknownReason: 'not_measured', provenance: bad.room.walls[3].lengthMm.provenance } });
    const r = parseProjectContent(bad);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      const codes = r.issues.map((i) => i.code);
      expect(codes).toEqual(expect.arrayContaining(['unknown_with_value', 'integer_mm', 'angle_flat', 'dangling_wall']));
    }
  });

  it('[L1-DOM-05] identifiants dupliqués refusés', () => {
    const bad = structuredClone(sample()) as unknown as Record<string, any>;
    bad.room.walls[1].id = bad.room.walls[0].id;
    const r = parseProjectContent(bad);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues.map((i) => i.code)).toContain('duplicate_id');
  });

  it('[T27] budget inconnu conservé comme inconnu (jamais 0)', () => {
    const c = sample();
    expect(c.budget.envelope.kind).toBe('unknown');
    expect('value' in c.budget.envelope).toBe(false);
    expect(parseProjectContent(c)).toMatchObject({ ok: true });
  });

  it('[L1-DOM-06] gabarit : longueurs inconnues, angles marqués « preset_assumption »', () => {
    const w = presetWalls('l_shape', AT);
    expect(w).toHaveLength(6);
    expect(w.every((x) => x.lengthMm.kind === 'unknown')).toBe(true);
    expect(w.map((x) => (x.interiorAngleDeg.kind === 'known' ? x.interiorAngleDeg.value : null))).toEqual([90, 90, 270, 90, 90, 90]);
    expect(w.every((x) => x.interiorAngleDeg.provenance.sourceType === 'preset_assumption')).toBe(true);
  });
});

describe('dépôt de projets (contrat API candidat)', () => {
  it('[L1-API-01] révision obsolète → 409, aucune écriture', async () => {
    const s = makeStore();
    const c = await s.create({ tenantId: 't1', origin: 'unknown', content: sample(), idempotencyKey: 'k1' });
    expect(c.status).toBe(201);
    const ok = await s.commitRevision({ tenantId: 't1', projectId: 'p1', expectedRevision: 1, content: sample(), idempotencyKey: 'k2' });
    expect(ok).toMatchObject({ status: 200 });
    const stale = await s.commitRevision({ tenantId: 't1', projectId: 'p1', expectedRevision: 1, content: sample(), idempotencyKey: 'k3' });
    expect(stale).toEqual({ status: 409, error: 'stale_revision', currentRevision: 2 });
    expect(s.listRevisions('t1', 'p1')).toHaveLength(2);
  });

  it('[L1-API-02] données invalides → 422 ; accès croisé tenant → 403 ; absent → 404', async () => {
    const s = makeStore();
    expect((await s.create({ tenantId: 't1', origin: 'unknown', content: { nope: true }, idempotencyKey: 'a' })).status).toBe(422);
    await s.create({ tenantId: 't1', origin: 'unknown', content: sample(), idempotencyKey: 'b' });
    expect(s.get('t2', 'p1').status).toBe(403);
    expect(s.get('t1', 'zzz').status).toBe(404);
    const cross = await s.commitRevision({ tenantId: 't2', projectId: 'p1', expectedRevision: 1, content: sample(), idempotencyKey: 'c' });
    expect(cross.status).toBe(403);
  });

  it('[L1-API-03] double soumission (même clé, même charge) idempotente ; même clé autre charge → 422', async () => {
    const s = makeStore();
    await s.create({ tenantId: 't1', origin: 'unknown', content: sample(), idempotencyKey: 'c1' });
    const a = await s.commitRevision({ tenantId: 't1', projectId: 'p1', expectedRevision: 1, content: sample(), idempotencyKey: 'dbl' });
    const b = await s.commitRevision({ tenantId: 't1', projectId: 'p1', expectedRevision: 1, content: sample(), idempotencyKey: 'dbl' });
    expect(a).toMatchObject({ status: 200, replayed: false });
    expect(b).toMatchObject({ status: 200, replayed: true });
    expect(s.listRevisions('t1', 'p1')).toHaveLength(2);
    const other = { ...sample(), name: 'autre' };
    const c = await s.commitRevision({ tenantId: 't1', projectId: 'p1', expectedRevision: 1, content: other, idempotencyKey: 'dbl' });
    expect(c).toMatchObject({ status: 422, error: 'idempotency_key_reuse' });
  });

  it('[L1-API-04] révisions immuables (gel profond) et empreinte par révision', async () => {
    const s = makeStore();
    await s.create({ tenantId: 't1', origin: 'unknown', content: sample(), idempotencyKey: 'x' });
    const revs = s.listRevisions('t1', 'p1')!;
    expect(Object.isFrozen(revs[0]!.content.room.walls[0])).toBe(true);
    expect(() => {
      (revs[0]!.content as { name: string }).name = 'piraté';
    }).toThrow();
    expect(revs[0]!.contentChecksum).toMatch(/^sha256:[0-9a-f]{64}$/);
  });
});
