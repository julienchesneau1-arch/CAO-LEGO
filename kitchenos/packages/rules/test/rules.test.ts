import { describe, expect, it } from 'vitest';
import { ROOM_FIXTURES } from '@kitchenos/fixtures';
import { parseProjectContent } from '@kitchenos/domain';
import { content } from '@kitchenos/fixtures';
import { evaluateRoom, RULESET, summarize } from '../src/index';
import type { RuleResult } from '../src/index';

const byRule = (rs: readonly RuleResult[], id: string) => rs.filter((r) => r.ruleId === id);
const one = (rs: readonly RuleResult[], id: string, subjectId?: string) => {
  const found = byRule(rs, id).filter((r) => subjectId === undefined || r.subject.id === subjectId);
  expect(found).toHaveLength(1);
  return found[0]!;
};

describe('fixtures', () => {
  it('[L1-FIX-01] toutes les fixtures sont structurellement valides et marquées synthétiques', () => {
    for (const [id, room] of Object.entries(ROOM_FIXTURES)) {
      const parsed = parseProjectContent(content(id, room));
      expect(parsed, id).toMatchObject({ ok: true });
      for (const w of room.walls) expect(w.lengthMm.provenance.sourceType).toBe('fixture_synthetic');
    }
  });
});

describe('règles Room', () => {
  it('[T01] F01 : aire 12 m², fermeture PASS, aucun FAIL', () => {
    const e = evaluateRoom(ROOM_FIXTURES.F01_RECT);
    expect(e.analysis.area).toEqual({ ok: true, areaMm2: 12_000_000 });
    expect(one(e.results, 'R-ROOM-002').status).toBe('PASS');
    expect(e.results.filter((r) => r.status === 'FAIL')).toEqual([]);
  });

  it('[T03] F05 nœud papillon : R-ROOM-005 FAIL, aire refusée', () => {
    const e = evaluateRoom(ROOM_FIXTURES.F05_BOWTIE);
    expect(one(e.results, 'R-ROOM-005').status).toBe('FAIL');
    expect(e.analysis.area).toMatchObject({ ok: false, reason: 'self_intersecting' });
  });

  it('[T04] F03 : FAIL fermeture avec mesure 150 mm, cotes saisies inchangées', () => {
    const before = JSON.stringify(ROOM_FIXTURES.F03_L_GAP);
    const r = one(evaluateRoom(ROOM_FIXTURES.F03_L_GAP).results, 'R-ROOM-002');
    expect(r.status).toBe('FAIL');
    expect(r.measure).toEqual({ value: 150, unit: 'mm' });
    expect(r.message).toContain('Aucune correction');
    expect(JSON.stringify(ROOM_FIXTURES.F03_L_GAP)).toBe(before);
  });

  it('[T05] F06 : ouverture hors mur → FAIL, dépassement 300 mm', () => {
    const r = one(evaluateRoom(ROOM_FIXTURES.F06_OPENINGS).results, 'R-OPEN-001', 'out1');
    expect(r.status).toBe('FAIL');
    expect(r.measure).toEqual({ value: 300, unit: 'mm' });
  });

  it('[T06] F07 : cotes en cm signalées, aucune conversion automatique', () => {
    const e = evaluateRoom(ROOM_FIXTURES.F07_CM);
    const r = one(e.results, 'R-UNIT-001');
    expect(r.status).toBe('UNKNOWN');
    expect(r.message).toMatch(/centimètres/);
    expect(ROOM_FIXTURES.F07_CM.walls.map((w) => (w.lengthMm.kind === 'known' ? w.lengthMm.value : null))).toEqual([400, 300, 400, 300]);
    expect(e.analysis.area).toEqual({ ok: true, areaMm2: 120_000 });
  });

  it('[T07] F06 : sens d’ouverture inconnu reste inconnu (UNKNOWN, pas de défaut)', () => {
    const r = one(evaluateRoom(ROOM_FIXTURES.F06_OPENINGS).results, 'R-OPEN-003', 'swingU');
    expect(r.status).toBe('UNKNOWN');
    expect(r.message).toContain('sens');
    const o = ROOM_FIXTURES.F06_OPENINGS.openings.find((x) => x.id === 'swingU')!;
    expect(o.swing.kind).toBe('unknown');
  });

  it('[A05] F06 : ouverture à allège inconnue = UNKNOWN', () => {
    const e = evaluateRoom(ROOM_FIXTURES.F06_OPENINGS);
    expect(one(e.results, 'R-OPEN-003', 'sillU').status).toBe('UNKNOWN');
    expect(one(e.results, 'R-OPEN-004', 'sillU').status).toBe('UNKNOWN');
  });

  it('[L1-RUL-01] F06 : chevauchement de 300 mm entre ovl1 et ovl2 détecté', () => {
    const r = one(evaluateRoom(ROOM_FIXTURES.F06_OPENINGS).results, 'R-OPEN-002', 'ovl2');
    expect(r.status).toBe('FAIL');
    expect(r.measure).toEqual({ value: 300, unit: 'mm' });
  });

  it('[A07] F08 : marche signalée, export technique bloqué, exploration non bloquée', () => {
    const e = evaluateRoom(ROOM_FIXTURES.F08_TECH);
    const r = one(e.results, 'R-LEVEL-001');
    expect(r.status).toBe('UNKNOWN');
    expect(r.severity).toBe('blocks_technical_export');
    expect(summarize(e.results).technicalExportBlockers).toContainEqual(r);
  });

  it('[M02-04] F08 : évier existant sans réseaux → arrivée et évacuation restent inconnues', () => {
    const e = evaluateRoom(ROOM_FIXTURES.F08_TECH);
    const water = one(e.results, 'R-UTIL-001', 'water_supply');
    const drain = one(e.results, 'R-UTIL-001', 'drain');
    expect(water.status).toBe('UNKNOWN');
    expect(drain.status).toBe('UNKNOWN');
    expect(water.message).toContain('pas une preuve');
    expect(ROOM_FIXTURES.F08_TECH.utilities).toEqual([]);
  });

  it('[M02-06] aucune prise renseignée : esquisse possible, validation technique non acquise', () => {
    const e = evaluateRoom(ROOM_FIXTURES.F01_RECT);
    const elec = one(e.results, 'R-UTIL-001', 'electric');
    expect(elec.status).toBe('UNKNOWN');
    expect(elec.severity).toBe('info');
    expect(e.analysis.area.ok).toBe(true);
  });

  it('[L1-RUL-02] F08 : radiateur sous fenêtre sans conflit de hauteur → PASS (pas de faux FAIL)', () => {
    expect(one(evaluateRoom(ROOM_FIXTURES.F08_TECH).results, 'R-OBS-002', 'rad1').status).toBe('PASS');
  });

  it('[L1-RUL-03] F09 incomplet : UNKNOWN (jamais PASS) pour fermeture, aire non calculée', () => {
    const e = evaluateRoom(ROOM_FIXTURES.F09_INCOMPLETE);
    expect(one(e.results, 'R-ROOM-002').status).toBe('UNKNOWN');
    expect(one(e.results, 'R-ROOM-001').status).toBe('UNKNOWN');
    expect(one(e.results, 'R-ROOM-006').status).toBe('UNKNOWN');
    expect(e.analysis.area.ok).toBe(false);
  });

  it('[L1-RUL-04] aucun verdict global ; aucune sévérité ne bloque l’exploration', () => {
    for (const room of Object.values(ROOM_FIXTURES)) {
      const e = evaluateRoom(room);
      const s = summarize(e.results);
      expect(Object.keys(s).sort()).toEqual(['counts', 'technicalExportBlockers', 'toVerify']);
      for (const r of e.results) expect(['info', 'warning', 'blocks_technical_export']).toContain(r.severity);
    }
  });

  it('[L1-RUL-05] règles versionnées avec source et statut de source ; évaluation déterministe', () => {
    const ids = RULESET.rules.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of RULESET.rules) {
      expect(r.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(r.source.length).toBeGreaterThan(0);
      expect(['DETERMINISTIC_GEOMETRY', 'HYPOTHESIS', 'DECLARED_PRD', 'DECLARED_OWNER']).toContain(r.sourceStatus);
    }
    const a = JSON.stringify(evaluateRoom(ROOM_FIXTURES.F06_OPENINGS).results);
    const b = JSON.stringify(evaluateRoom(ROOM_FIXTURES.F06_OPENINGS).results);
    expect(a).toBe(b);
  });

  it('[L1-RUL-06] F04 mur biais : fermeture PASS, angles non droits acceptés', () => {
    const e = evaluateRoom(ROOM_FIXTURES.F04_TRAPEZOID);
    expect(one(e.results, 'R-ROOM-002').status).toBe('PASS');
    expect(one(e.results, 'R-ROOM-003').status).toBe('PASS');
    expect(e.analysis.area.ok).toBe(true);
  });
});
