import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  convexPenetrationMm,
  findSelfIntersection,
  placeSpanOnWall,
  rigid,
  roomArea,
  signedArea,
  surveyFromPolygon,
  traceSurvey,
  vec,
  wallFrame,
  wallRectangle,
} from '../src/index';
import type { Vec2 } from '../src/index';

const SEED = 20261208; // graine fixe : exécutions reproductibles
const TOL = 1;

describe('traceSurvey / roomArea', () => {
  it('[T01] rectangle 4000×3000 = 12 m² exactement', () => {
    const t = traceSurvey(
      [4000, 3000, 4000, 3000].map((L) => ({ lengthMm: L, interiorAngleDeg: 90 })),
      TOL,
    );
    expect(t.status).toBe('closed');
    expect(t.closureErrorMm).toBe(0);
    const a = roomArea(t);
    expect(a).toEqual({ ok: true, areaMm2: 12_000_000 });
  });

  it('[T02] L : aire = calcul indépendant par décomposition (4000×1500 + 2000×1500)', () => {
    const lengths = [4000, 1500, 2000, 1500, 2000, 3000];
    const angles = [90, 90, 270, 90, 90, 90];
    const t = traceSurvey(lengths.map((L, i) => ({ lengthMm: L, interiorAngleDeg: angles[i]! })), TOL);
    const independent = 4000 * 1500 + 2000 * 1500;
    expect(roomArea(t)).toEqual({ ok: true, areaMm2: independent });
  });

  it('[T03] polygone auto-intersectant rejeté (aire refusée, arêtes identifiées)', () => {
    const bowtie = [vec(0, 0), vec(4000, 3000), vec(4000, 0), vec(0, 3000)];
    expect(findSelfIntersection(bowtie)).toEqual({ edgeA: 0, edgeB: 2 });
    const t = traceSurvey(surveyFromPolygon(bowtie), TOL);
    expect(t.status).toBe('closed');
    expect(roomArea(t)).toEqual({ ok: false, reason: 'self_intersecting' });
  });

  it('[T04] mur 3200 vs somme 3350 : écart 150 mm mesuré, aucune correction', () => {
    const lengths = [4000, 1500, 2000, 1850, 2000, 3200];
    const segs = lengths.map((L, i) => ({ lengthMm: L, interiorAngleDeg: [90, 90, 270, 90, 90, 90][i]! }));
    const t = traceSurvey(segs, TOL);
    expect(t.status).toBe('not_closed');
    expect(t.closureErrorMm).toBe(150);
    expect(t.closureError).toEqual({ x: 0, y: 150 });
    expect(roomArea(t)).toEqual({ ok: false, reason: 'not_closed' });
    // Entrée intacte : aucune « correction silencieuse ».
    expect(segs.map((s) => s.lengthMm)).toEqual(lengths);
  });

  it('[L1-GEO-01] inconnue jamais remplacée par 0 : tracé incomplet, pas d’aire', () => {
    const t = traceSurvey(
      [
        { lengthMm: 4000, interiorAngleDeg: 90 },
        { lengthMm: null, interiorAngleDeg: 90 },
        { lengthMm: 4000, interiorAngleDeg: 90 },
        { lengthMm: 3000, interiorAngleDeg: 90 },
      ],
      TOL,
    );
    expect(t.status).toBe('incomplete');
    expect(t.firstUnknownIndex).toBe(1);
    expect(t.points).toHaveLength(2);
    expect(t.closureErrorMm).toBeNull();
    expect(roomArea(t)).toEqual({ ok: false, reason: 'not_closed' });
  });

  it('[L1-GEO-02] sens horaire refusé (convention CCW documentée)', () => {
    const t = traceSurvey([4000, 3000, 4000, 3000].map((L) => ({ lengthMm: L, interiorAngleDeg: 270 })), TOL);
    expect(t.status).toBe('closed');
    expect(roomArea(t)).toEqual({ ok: false, reason: 'clockwise' });
  });

  it('[L1-GEO-03] mur biais (7-24-25) : angles non droits, fermeture < 1e-6 mm', () => {
    const v = [vec(0, 0), vec(4000, 0), vec(4000, 2400), vec(700, 2400)];
    const s = surveyFromPolygon(v);
    expect(s.map((x) => x.lengthMm)).toEqual([4000, 2400, 3300, 2500]);
    const t = traceSurvey(s, TOL);
    expect(t.closureErrorMm!).toBeLessThan(1e-6);
    expect(roomArea(t)).toMatchObject({ ok: true });
    if (roomArea(t).ok) expect((roomArea(t) as { areaMm2: number }).areaMm2).toBeCloseTo(signedArea(v), 3);
  });

  it('[L1-GEO-04] angle arrondi à 0,1° sur mur biais : écart > tolérance, signalé', () => {
    const s = surveyFromPolygon([vec(0, 0), vec(4000, 0), vec(4000, 2400), vec(700, 2400)]).map((x) => ({
      lengthMm: x.lengthMm,
      interiorAngleDeg: Math.round(x.interiorAngleDeg! * 10) / 10,
    }));
    const t = traceSurvey(s, TOL);
    expect(t.status).toBe('not_closed');
    expect(t.closureErrorMm!).toBeGreaterThan(TOL);
  });
});

/* ------------------------- Propriétés ------------------------- */

/** Polygone convexe CCW aléatoire : enveloppe convexe de points entiers (mm). */
const convexPolygon = fc
  .array(fc.tuple(fc.integer({ min: 0, max: 8000 }), fc.integer({ min: 0, max: 8000 })), { minLength: 3, maxLength: 24 })
  .map((pts) => convexHull(pts.map(([x, y]) => vec(x, y))))
  .filter((h) => h.length >= 3 && signedArea(h) > 1000);

function convexHull(points: Vec2[]): Vec2[] {
  const p = [...new Map(points.map((q) => [`${q.x},${q.y}`, q])).values()].sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 3) return p;
  const cr = (o: Vec2, a: Vec2, b: Vec2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Vec2[] = [];
  for (const q of p) {
    while (lower.length >= 2 && cr(lower[lower.length - 2]!, lower[lower.length - 1]!, q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: Vec2[] = [];
  for (const q of [...p].reverse()) {
    while (upper.length >= 2 && cr(upper[upper.length - 2]!, upper[upper.length - 1]!, q) <= 0) upper.pop();
    upper.push(q);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

describe('propriétés (fast-check, graine fixe)', () => {
  it('[L1-PROP-01] relevé ↔ polygone : aller-retour ferme et conserve l’aire', () => {
    fc.assert(
      fc.property(convexPolygon, (poly) => {
        const t = traceSurvey(surveyFromPolygon(poly), TOL);
        expect(t.status).toBe('closed');
        const a = roomArea(t);
        expect(a.ok).toBe(true);
        if (a.ok) expect(Math.abs(a.areaMm2 - signedArea(poly)) / signedArea(poly)).toBeLessThan(1e-9);
      }),
      { seed: SEED, numRuns: 300 },
    );
  });

  it('[L1-PROP-02] aire invariante par transformation rigide ; orientation inversée = aire opposée', () => {
    fc.assert(
      fc.property(convexPolygon, fc.double({ min: -180, max: 180, noNaN: true }), fc.integer({ min: -1e5, max: 1e5 }), (poly, ang, tx) => {
        const moved = poly.map((p) => rigid(p, ang, vec(tx, -tx)));
        const a0 = signedArea(poly);
        expect(Math.abs(signedArea(moved) - a0) / a0).toBeLessThan(1e-9);
        expect(signedArea([...poly].reverse())).toBeCloseTo(-a0, 6);
      }),
      { seed: SEED, numRuns: 300 },
    );
  });

  it('[L1-PROP-03] rectangle W×H quelconque : aire exacte W·H, fermeture exacte', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 20000 }), fc.integer({ min: 1, max: 20000 }), (w, h) => {
        const t = traceSurvey([w, h, w, h].map((L) => ({ lengthMm: L, interiorAngleDeg: 90 })), 0);
        expect(t.closureErrorMm).toBe(0);
        expect(roomArea(t)).toEqual({ ok: true, areaMm2: w * h });
      }),
      { seed: SEED, numRuns: 500 },
    );
  });

  it('[L1-PROP-04] polygone convexe jamais signalé auto-intersectant', () => {
    fc.assert(
      fc.property(convexPolygon, (poly) => {
        expect(findSelfIntersection(poly)).toBeNull();
      }),
      { seed: SEED, numRuns: 300 },
    );
  });
});

describe('placement et collisions', () => {
  const frame = wallFrame(vec(0, 0), vec(3000, 0));

  it('[T05] ouverture hors mur rejetée, dépassement mesuré, aucune troncature', () => {
    expect(placeSpanOnWall(frame, 2500, 800)).toEqual({ ok: false, reason: 'exceeds_wall', overflowMm: 300 });
    expect(placeSpanOnWall(frame, -10, 800)).toMatchObject({ ok: false, reason: 'negative_offset' });
    expect(placeSpanOnWall(frame, 2200, 800)).toMatchObject({ ok: true });
  });

  it('[T08] collision de modules signalée (noyau SAT) ; contact bord à bord ≠ collision', () => {
    const f = wallFrame(vec(0, 0), vec(4000, 0));
    const m1 = wallRectangle(f, 0, 600, 580);
    const m2 = wallRectangle(f, 500, 600, 580);
    const m3 = wallRectangle(f, 600, 600, 580);
    expect(convexPenetrationMm(m1, m2)).toBeCloseTo(100, 9);
    expect(convexPenetrationMm(m1, m3)).toBe(0);
    // Rotation quelconque : la pénétration est invariante.
    const rot = (p: Vec2[]) => p.map((q) => rigid(q, 33, vec(250, -40)));
    expect(convexPenetrationMm(rot(m1), rot(m2))).toBeCloseTo(100, 6);
  });

  it('[L1-PROP-05] SAT symétrique et nulle après éloignement', () => {
    const rect = fc.tuple(fc.integer({ min: 0, max: 3000 }), fc.integer({ min: 1, max: 1200 }), fc.integer({ min: 1, max: 900 }));
    fc.assert(
      fc.property(rect, rect, fc.double({ min: 0, max: 360, noNaN: true }), ([o1, w1, d1], [o2, w2, d2], ang) => {
        const f = wallFrame(vec(0, 0), vec(10000, 0));
        const a = wallRectangle(f, o1, w1, d1).map((p) => rigid(p, ang, vec(0, 0)));
        const b = wallRectangle(f, o2, w2, d2).map((p) => rigid(p, ang, vec(0, 0)));
        expect(convexPenetrationMm(a, b)).toBeCloseTo(convexPenetrationMm(b, a), 6);
        const far = b.map((p) => rigid(p, 0, vec(50000, 50000)));
        expect(convexPenetrationMm(a, far)).toBe(0);
      }),
      { seed: SEED, numRuns: 300 },
    );
  });
});
