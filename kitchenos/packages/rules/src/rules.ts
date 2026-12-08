/**
 * Moteur de règles Room — L1.
 * Statuts : PASS (contrôle local satisfait, données suffisantes) | FAIL (contradiction démontrée)
 * | UNKNOWN (données insuffisantes) | NOT_APPLICABLE. Jamais de verdict global.
 * Sévérités : aucune ne bloque l'exploration (PRD S07) ; `blocks_technical_export` bloque
 * seulement un futur export technique vers un logiciel de conception, jamais le dessin ni le dossier PDF.
 */
import type { Measured, Opening, Room } from '@kitchenos/domain';
import { valueOrNull } from '@kitchenos/domain';
import { intervalsOverlap, placeSpanOnWall } from '@kitchenos/geometry';
import { analyzeRoom, DEFAULT_PARAMS } from './analyze';
import type { RoomAnalysis, RuleParams } from './analyze';

export type RuleStatus = 'PASS' | 'FAIL' | 'UNKNOWN' | 'NOT_APPLICABLE';
export type Severity = 'info' | 'warning' | 'blocks_technical_export';
export type SubjectKind = 'room' | 'wall' | 'opening' | 'obstacle' | 'level_change' | 'utility';

export interface RuleResult {
  readonly ruleId: string;
  readonly ruleVersion: string;
  readonly status: RuleStatus;
  readonly severity: Severity;
  readonly subject: { readonly kind: SubjectKind; readonly id: string };
  readonly message: string;
  readonly measure: { readonly value: number; readonly unit: 'mm' | 'deg' | 'mm2' } | null;
  /** Chemins JSON des données utilisées (preuve). */
  readonly evidence: readonly string[];
  readonly alternatives: readonly string[];
}

export interface RuleDefinition {
  readonly id: string;
  readonly version: string;
  readonly category: 'completeness' | 'geometry' | 'units' | 'technical';
  readonly title: string;
  /** Source de la règle ; `HYPOTHESIS` = paramètre/heuristique non validé par Julien. */
  readonly source: string;
  /** DECLARED_OWNER : seuil validé explicitement par le propriétaire produit (Julien), avec date. */
  readonly sourceStatus: 'DETERMINISTIC_GEOMETRY' | 'HYPOTHESIS' | 'DECLARED_PRD' | 'DECLARED_OWNER';
  readonly requiredData: readonly string[];
  evaluate(ctx: RuleContext): RuleResult[];
}

export interface RuleContext {
  readonly room: Room;
  readonly analysis: RoomAnalysis;
  readonly params: RuleParams;
}

const r = (
  def: Pick<RuleDefinition, 'id' | 'version'>,
  status: RuleStatus,
  severity: Severity,
  subject: RuleResult['subject'],
  message: string,
  extra: Partial<Pick<RuleResult, 'measure' | 'evidence' | 'alternatives'>> = {},
): RuleResult => ({
  ruleId: def.id,
  ruleVersion: def.version,
  status,
  severity,
  subject,
  message,
  measure: extra.measure ?? null,
  evidence: extra.evidence ?? [],
  alternatives: extra.alternatives ?? [],
});

const fmt = (n: number): string => (Math.round(n * 10) / 10).toLocaleString('fr-FR');
const wallIndex = (room: Room, id: string): number => room.walls.findIndex((w) => w.id === id);
const missing = (fields: Record<string, Measured<unknown>>): string[] =>
  Object.entries(fields)
    .filter(([, m]) => m.kind === 'unknown')
    .map(([k]) => k);

const ROOM_WALLS_KNOWN: RuleDefinition = {
  id: 'R-ROOM-001',
  version: '1.0.0',
  category: 'completeness',
  title: 'Toutes les longueurs et angles de murs sont renseignés',
  source: 'PRD V3 §5 (pas de dimension implicite)',
  sourceStatus: 'DECLARED_PRD',
  requiredData: ['room.walls[].lengthMm', 'room.walls[].interiorAngleDeg'],
  evaluate({ room }) {
    const unknownWalls = room.walls.filter((w) => w.lengthMm.kind === 'unknown' || w.interiorAngleDeg.kind === 'unknown');
    if (unknownWalls.length === 0) {
      return [r(this, 'PASS', 'info', { kind: 'room', id: room.id }, 'Toutes les cotes de murs sont renseignées.')];
    }
    return [
      r(this, 'UNKNOWN', 'warning', { kind: 'room', id: room.id },
        `Cotes manquantes : ${unknownWalls.map((w) => w.label).join(', ')}. Le plan reste une esquisse.`,
        { evidence: unknownWalls.map((w) => `room.walls[${room.walls.indexOf(w)}]`), alternatives: ['Mesurer les murs manquants', 'Demander le relevé au concepteur'] }),
    ];
  },
};

const ROOM_CLOSURE: RuleDefinition = {
  id: 'R-ROOM-002',
  version: '1.0.1',
  category: 'geometry',
  title: 'Le relevé ferme (arrivée du dernier mur = départ)',
  source: 'Géométrie déterministe ; tolérance = paramètre H-12 (1 mm, validé par Julien le 2026-12-08)',
  sourceStatus: 'DETERMINISTIC_GEOMETRY',
  requiredData: ['room.walls[].lengthMm', 'room.walls[].interiorAngleDeg'],
  evaluate({ room, analysis, params }) {
    const t = analysis.trace;
    const subject = { kind: 'room' as const, id: room.id };
    if (t.status === 'incomplete' || t.status === 'empty' || t.closureError === null || t.closureErrorMm === null) {
      return [r(this, 'UNKNOWN', 'warning', subject, 'Fermeture non vérifiable : relevé incomplet.')];
    }
    const measure = { value: t.closureErrorMm, unit: 'mm' as const };
    if (t.status === 'closed') {
      return [r(this, 'PASS', 'info', subject, `Le relevé ferme (écart ${fmt(t.closureErrorMm)} mm ≤ ${params.closureToleranceMm} mm).`, { measure })];
    }
    return [
      r(this, 'FAIL', 'blocks_technical_export', subject,
        `Écart de fermeture : ${fmt(t.closureErrorMm)} mm (Δx ${fmt(t.closureError.x)} mm, Δy ${fmt(t.closureError.y)} mm). ` +
          'Aucune correction appliquée : les cotes saisies sont conservées telles quelles.',
        { measure, evidence: ['room.walls'], alternatives: ['Re-mesurer les murs concernés', 'Vérifier les angles (équerre)', 'Faire valider le relevé par le concepteur'] }),
    ];
  },
};

const ROOM_ANGLE_SUM: RuleDefinition = {
  id: 'R-ROOM-003',
  version: '1.0.0',
  category: 'geometry',
  title: 'Somme des angles intérieurs = (n−2)×180°',
  source: 'Géométrie euclidienne (polygone simple) ; tolérance = paramètre H-13',
  sourceStatus: 'DETERMINISTIC_GEOMETRY',
  requiredData: ['room.walls[].interiorAngleDeg'],
  evaluate({ room, analysis, params }) {
    const e = analysis.trace.angleSumErrorDeg;
    const subject = { kind: 'room' as const, id: room.id };
    if (e === null) return [r(this, 'UNKNOWN', 'warning', subject, 'Somme des angles non vérifiable : angle(s) inconnu(s).')];
    const measure = { value: e, unit: 'deg' as const };
    if (Math.abs(e) <= params.angleSumToleranceDeg) return [r(this, 'PASS', 'info', subject, 'Somme des angles cohérente.', { measure })];
    return [
      r(this, 'FAIL', 'blocks_technical_export', subject,
        `Somme des angles incohérente : écart ${fmt(e)}° par rapport à ${(room.walls.length - 2) * 180}°.`,
        { measure, alternatives: ['Vérifier chaque angle', 'Vérifier le sens de parcours des murs'] }),
    ];
  },
};

const ROOM_PRESET_ANGLES: RuleDefinition = {
  id: 'R-ROOM-004',
  version: '1.0.0',
  category: 'completeness',
  title: 'Angles issus d’un gabarit non vérifiés',
  source: 'PRD V3 §5 (pas de dimension implicite) — un gabarit pose une hypothèse',
  sourceStatus: 'DECLARED_PRD',
  requiredData: ['room.walls[].interiorAngleDeg.provenance'],
  evaluate({ room }) {
    const preset = room.walls.filter(
      (w) => w.interiorAngleDeg.kind === 'known' && w.interiorAngleDeg.provenance.sourceType === 'preset_assumption',
    );
    const subject = { kind: 'room' as const, id: room.id };
    if (preset.length === 0) return [r(this, 'PASS', 'info', subject, 'Aucun angle supposé par gabarit.')];
    return [
      r(this, 'UNKNOWN', 'warning', subject,
        `${preset.length} angle(s) supposé(s) par le gabarit (90°/270°), non mesuré(s) : ${preset.map((w) => w.label).join(', ')}.`,
        { evidence: preset.map((w) => `room.walls[${room.walls.indexOf(w)}].interiorAngleDeg`), alternatives: ['Mesurer les angles ou confirmer l’équerrage'] }),
    ];
  },
};

const ROOM_SIMPLE: RuleDefinition = {
  id: 'R-ROOM-005',
  version: '1.0.0',
  category: 'geometry',
  title: 'Le contour ne se recoupe pas',
  source: 'Géométrie déterministe',
  sourceStatus: 'DETERMINISTIC_GEOMETRY',
  requiredData: ['room.walls'],
  evaluate({ room, analysis }) {
    const subject = { kind: 'room' as const, id: room.id };
    if (analysis.trace.status !== 'closed') return [r(this, 'UNKNOWN', 'warning', subject, 'Contour non fermé : auto-intersection non vérifiable.')];
    const si = analysis.selfIntersection;
    if (si === null) return [r(this, 'PASS', 'info', subject, 'Contour simple (aucun croisement).')];
    const a = room.walls[si.edgeA]?.label ?? `#${si.edgeA}`;
    const b = room.walls[si.edgeB]?.label ?? `#${si.edgeB}`;
    return [
      r(this, 'FAIL', 'blocks_technical_export', subject, `Le contour se recoupe (${a} × ${b}) : surface non calculée.`,
        { evidence: [`room.walls[${si.edgeA}]`, `room.walls[${si.edgeB}]`], alternatives: ['Vérifier l’ordre des murs et les angles (270° = angle rentrant)'] }),
    ];
  },
};

const ROOM_CEILING: RuleDefinition = {
  id: 'R-ROOM-006',
  version: '1.0.0',
  category: 'completeness',
  title: 'Hauteur sous plafond renseignée',
  source: 'PRD addendum 01 (Room — exigences métier)',
  sourceStatus: 'DECLARED_PRD',
  requiredData: ['room.ceilingHeightMm'],
  evaluate({ room }) {
    const subject = { kind: 'room' as const, id: room.id };
    return room.ceilingHeightMm.kind === 'known'
      ? [r(this, 'PASS', 'info', subject, `Hauteur sous plafond : ${room.ceilingHeightMm.value} mm.`)]
      : [r(this, 'UNKNOWN', 'warning', subject, 'Hauteur sous plafond inconnue.', { alternatives: ['Mesurer la hauteur sous plafond'] })];
  },
};

const UNITS: RuleDefinition = {
  id: 'R-UNIT-001',
  version: '1.0.1',
  category: 'units',
  title: 'Unités plausibles (mm)',
  source: 'Heuristique CTO — seuils H-14 validés par Julien le 2026-12-08',
  sourceStatus: 'DECLARED_OWNER',
  requiredData: ['room.walls[].lengthMm'],
  evaluate({ room, params }) {
    const subject = { kind: 'room' as const, id: room.id };
    const lens = room.walls.flatMap((w, i) => (w.lengthMm.kind === 'known' ? [{ i, w, v: w.lengthMm.value }] : []));
    if (lens.length < 3) return [r(this, 'NOT_APPLICABLE', 'info', subject, 'Moins de 3 cotes connues : contrôle d’unités non applicable.')];
    if (lens.every((l) => l.v < params.unitSuspicionMaxWallMm)) {
      return [
        r(this, 'UNKNOWN', 'warning', subject,
          `Toutes les cotes sont < ${params.unitSuspicionMaxWallMm} mm : saisie en centimètres ? Aucune conversion automatique.`,
          { evidence: lens.map((l) => `room.walls[${l.i}].lengthMm`), alternatives: ['Confirmer que les cotes sont en millimètres', 'Ressaisir en millimètres (×10 si saisi en cm)'] }),
      ];
    }
    const sorted = lens.map((l) => l.v).sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)]!;
    const outliers = lens.filter((l) => l.v < params.unitOutlierRatio * median && l.v < params.unitSuspicionMaxWallMm);
    if (outliers.length === 0) return [r(this, 'PASS', 'info', subject, 'Aucune incohérence d’unité détectée par l’heuristique.')];
    return outliers.map((o) =>
      r(this, 'UNKNOWN', 'warning', { kind: 'wall', id: o.w.id },
        `${o.w.label} = ${o.v} mm, très inférieur à la médiane (${median} mm) : unité à vérifier.`,
        { measure: { value: o.v, unit: 'mm' }, evidence: [`room.walls[${o.i}].lengthMm`], alternatives: ['Confirmer la cote'] }),
    );
  },
};

function openingSpan(o: Opening): { from: number; to: number } | null {
  const off = valueOrNull(o.offsetMm);
  const w = valueOrNull(o.widthMm);
  return off === null || w === null ? null : { from: off, to: off + w };
}

const OPENING_PLACEMENT: RuleDefinition = {
  id: 'R-OPEN-001',
  version: '1.0.0',
  category: 'geometry',
  title: 'L’ouverture tient dans son mur',
  source: 'Géométrie déterministe (tolérance 0 mm)',
  sourceStatus: 'DETERMINISTIC_GEOMETRY',
  requiredData: ['opening.offsetMm', 'opening.widthMm', 'wall.lengthMm'],
  evaluate({ room, analysis }) {
    return room.openings.map((o) => {
      const subject = { kind: 'opening' as const, id: o.id };
      const wi = wallIndex(room, o.wallId);
      const frame = analysis.frames[wi] ?? null;
      const off = valueOrNull(o.offsetMm);
      const w = valueOrNull(o.widthMm);
      const ev = [`room.openings[${room.openings.indexOf(o)}]`, `room.walls[${wi}].lengthMm`];
      if (frame === null || off === null || w === null) {
        return r(this, 'UNKNOWN', 'warning', subject, 'Position non vérifiable : position, largeur ou longueur du mur inconnue.', { evidence: ev });
      }
      const p = placeSpanOnWall(frame, off, w);
      if (p.ok) return r(this, 'PASS', 'info', subject, 'Ouverture contenue dans son mur.', { evidence: ev });
      return r(this, 'FAIL', 'blocks_technical_export', subject,
        p.reason === 'exceeds_wall'
          ? `Ouverture hors mur : dépasse de ${fmt(p.overflowMm)} mm (${off} + ${w} > ${fmt(frame.lengthMm)} mm). Non placée sur le plan.`
          : 'Position d’ouverture invalide. Non placée sur le plan.',
        { measure: { value: p.overflowMm, unit: 'mm' }, evidence: ev, alternatives: ['Corriger la position', 'Corriger la largeur', 'Vérifier la longueur du mur'] });
    });
  },
};

const OPENING_OVERLAP: RuleDefinition = {
  id: 'R-OPEN-002',
  version: '1.0.0',
  category: 'geometry',
  title: 'Pas de chevauchement d’ouvertures sur un même mur',
  source: 'Géométrie déterministe',
  sourceStatus: 'DETERMINISTIC_GEOMETRY',
  requiredData: ['opening.offsetMm', 'opening.widthMm'],
  evaluate({ room }) {
    const out: RuleResult[] = [];
    const byWall = new Map<string, { o: Opening; s: { from: number; to: number } }[]>();
    for (const o of room.openings) {
      const s = openingSpan(o);
      if (s === null) continue;
      const list = byWall.get(o.wallId) ?? [];
      list.push({ o, s });
      byWall.set(o.wallId, list);
    }
    // Tri puis balayage : O(k log k) par mur.
    for (const list of byWall.values()) {
      list.sort((a, b) => a.s.from - b.s.from || a.o.id.localeCompare(b.o.id));
      let reach = list[0];
      for (let i = 1; i < list.length; i++) {
        const cur = list[i]!;
        const ov = reach ? intervalsOverlap(reach.s.from, reach.s.to, cur.s.from, cur.s.to) : 0;
        if (reach && ov > 0) {
          out.push(r(this, 'FAIL', 'blocks_technical_export', { kind: 'opening', id: cur.o.id },
            `Chevauchement de ${fmt(ov)} mm avec l’ouverture ${reach.o.id} sur le même mur.`,
            { measure: { value: ov, unit: 'mm' }, alternatives: ['Corriger les positions'] }));
        }
        if (!reach || cur.s.to > reach.s.to) reach = cur;
      }
    }
    return out;
  },
};

const OPENING_DATA: RuleDefinition = {
  id: 'R-OPEN-003',
  version: '1.0.0',
  category: 'completeness',
  title: 'Données d’ouverture complètes (hauteur, allège, sens)',
  source: 'PRD addendum 01 (A05) et T07',
  sourceStatus: 'DECLARED_PRD',
  requiredData: ['opening.heightMm', 'opening.sillHeightMm', 'opening.swing'],
  evaluate({ room }) {
    return room.openings.map((o) => {
      const miss = missing({ hauteur: o.heightMm, allège: o.sillHeightMm, sens: o.swing, position: o.offsetMm, largeur: o.widthMm });
      const subject = { kind: 'opening' as const, id: o.id };
      return miss.length === 0
        ? r(this, 'PASS', 'info', subject, 'Données d’ouverture complètes.')
        : r(this, 'UNKNOWN', 'warning', subject, `Inconnu(s) conservé(s) : ${miss.join(', ')}. Aucune valeur par défaut appliquée.`,
            { evidence: [`room.openings[${room.openings.indexOf(o)}]`], alternatives: ['Mesurer / confirmer sur place'] });
    });
  },
};

const OPENING_VERTICAL: RuleDefinition = {
  id: 'R-OPEN-004',
  version: '1.0.0',
  category: 'geometry',
  title: 'Allège + hauteur ≤ hauteur sous plafond',
  source: 'Géométrie déterministe',
  sourceStatus: 'DETERMINISTIC_GEOMETRY',
  requiredData: ['opening.sillHeightMm', 'opening.heightMm', 'room.ceilingHeightMm'],
  evaluate({ room }) {
    const ceil = valueOrNull(room.ceilingHeightMm);
    return room.openings.map((o) => {
      const subject = { kind: 'opening' as const, id: o.id };
      const sill = valueOrNull(o.sillHeightMm);
      const h = valueOrNull(o.heightMm);
      if (ceil === null || sill === null || h === null) return r(this, 'UNKNOWN', 'info', subject, 'Contrôle vertical non vérifiable (donnée inconnue).');
      const top = sill + h;
      return top <= ceil
        ? r(this, 'PASS', 'info', subject, `Haut d’ouverture ${top} mm ≤ plafond ${ceil} mm.`)
        : r(this, 'FAIL', 'blocks_technical_export', subject, `Haut d’ouverture ${top} mm > plafond ${ceil} mm.`,
            { measure: { value: top - ceil, unit: 'mm' }, alternatives: ['Vérifier allège, hauteur et plafond'] });
    });
  },
};

const OBSTACLE_PLACEMENT: RuleDefinition = {
  id: 'R-OBS-001',
  version: '1.0.0',
  category: 'geometry',
  title: 'L’élément fixe tient dans son mur',
  source: 'Géométrie déterministe',
  sourceStatus: 'DETERMINISTIC_GEOMETRY',
  requiredData: ['obstacle.placement.offsetMm', 'obstacle.widthMm', 'wall.lengthMm'],
  evaluate({ room, analysis }) {
    return room.obstacles.map((ob) => {
      const subject = { kind: 'obstacle' as const, id: ob.id };
      const frame = analysis.frames[wallIndex(room, ob.placement.wallId)] ?? null;
      const off = valueOrNull(ob.placement.offsetMm);
      const w = valueOrNull(ob.widthMm);
      if (frame === null || off === null || w === null) return r(this, 'UNKNOWN', 'warning', subject, `${ob.label} : position non vérifiable (donnée inconnue).`);
      const p = placeSpanOnWall(frame, off, w);
      return p.ok
        ? r(this, 'PASS', 'info', subject, `${ob.label} contenu dans son mur.`)
        : r(this, 'FAIL', 'blocks_technical_export', subject, `${ob.label} dépasse de son mur de ${fmt(p.overflowMm)} mm.`,
            { measure: { value: p.overflowMm, unit: 'mm' }, alternatives: ['Corriger la position ou la largeur'] });
    });
  },
};

const OBSTACLE_VS_OPENING: RuleDefinition = {
  id: 'R-OBS-002',
  version: '1.0.0',
  category: 'geometry',
  title: 'Élément fixe et ouverture ne se superposent pas (plan + hauteur)',
  source: 'Géométrie déterministe',
  sourceStatus: 'DETERMINISTIC_GEOMETRY',
  requiredData: ['obstacle.*', 'opening.*'],
  evaluate({ room }) {
    const out: RuleResult[] = [];
    for (const ob of room.obstacles) {
      const off = valueOrNull(ob.placement.offsetMm);
      const w = valueOrNull(ob.widthMm);
      for (const o of room.openings.filter((x) => x.wallId === ob.placement.wallId)) {
        const s = openingSpan(o);
        const subject = { kind: 'obstacle' as const, id: ob.id };
        if (off === null || w === null || s === null) {
          out.push(r(this, 'UNKNOWN', 'info', subject, `${ob.label} / ${o.id} : superposition non vérifiable.`));
          continue;
        }
        const horiz = intervalsOverlap(off, off + w, s.from, s.to);
        if (horiz === 0) continue;
        const elev = valueOrNull(ob.elevationMm);
        const h = valueOrNull(ob.heightMm);
        const sill = valueOrNull(o.sillHeightMm);
        const oh = valueOrNull(o.heightMm);
        if (elev === null || h === null || sill === null || oh === null) {
          out.push(r(this, 'UNKNOWN', 'warning', subject, `${ob.label} sous/devant ${o.id} : hauteurs inconnues, conflit non vérifiable.`));
          continue;
        }
        const vert = intervalsOverlap(elev, elev + h, sill, sill + oh);
        out.push(vert > 0
          ? r(this, 'FAIL', 'warning', subject, `${ob.label} empiète sur ${o.id} (${fmt(horiz)} mm en plan, ${fmt(vert)} mm en hauteur).`, { measure: { value: vert, unit: 'mm' } })
          : r(this, 'PASS', 'info', subject, `${ob.label} sous ${o.id} sans conflit de hauteur.`));
      }
    }
    return out;
  },
};

const LEVEL_CHANGE: RuleDefinition = {
  id: 'R-LEVEL-001',
  version: '1.0.0',
  category: 'technical',
  title: 'Changement de niveau non représenté par la géométrie 2D',
  source: 'PRD addendum 01 (A07)',
  sourceStatus: 'DECLARED_PRD',
  requiredData: ['room.levelChanges'],
  evaluate({ room }) {
    return room.levelChanges.map((l) =>
      r(this, 'UNKNOWN', 'blocks_technical_export', { kind: 'level_change', id: l.id },
        `Changement de niveau « ${l.description} » non supporté par le modèle 2D : signalé, export technique bloqué.`,
        { alternatives: ['Faire relever la marche par le concepteur'] }),
    );
  },
};

const UTILITIES: RuleDefinition = {
  id: 'R-UTIL-001',
  version: '1.0.0',
  category: 'technical',
  title: 'Réseaux (eau, évacuation, électricité) localisés',
  source: 'PRD atelier 02 (évier existant = indice, pas preuve ; esquisse possible sans réseaux)',
  sourceStatus: 'DECLARED_PRD',
  requiredData: ['room.utilities'],
  evaluate({ room }) {
    const hasSink = room.obstacles.some((o) => o.kind === 'existing_sink');
    const LABEL = { water_supply: 'Arrivée d’eau', drain: 'Évacuation', electric: 'Alimentation électrique' } as const;
    return (['water_supply', 'drain', 'electric'] as const).map((k) => {
      const located = room.utilities.some((u) => u.kind === k && u.location.kind === 'known');
      const subject = { kind: 'utility' as const, id: k };
      return located
        ? r(this, 'PASS', 'info', subject, `${LABEL[k]} positionnée (déclaratif, non vérifié techniquement).`)
        : r(this, 'UNKNOWN', 'info', subject,
            `${LABEL[k]} : position inconnue — esquisse possible, validation technique non acquise.` +
              (hasSink && k !== 'electric' ? ' Un évier existant n’est pas une preuve de position.' : ''));
    });
  },
};

export const RULESET = Object.freeze({
  id: 'kitchenos-room',
  version: '0.1.1-L1',
  rules: [
    ROOM_WALLS_KNOWN, ROOM_CLOSURE, ROOM_ANGLE_SUM, ROOM_PRESET_ANGLES, ROOM_SIMPLE, ROOM_CEILING,
    UNITS, OPENING_PLACEMENT, OPENING_OVERLAP, OPENING_DATA, OPENING_VERTICAL,
    OBSTACLE_PLACEMENT, OBSTACLE_VS_OPENING, LEVEL_CHANGE, UTILITIES,
  ] as readonly RuleDefinition[],
});

export interface Evaluation {
  readonly rulesetId: string;
  readonly rulesetVersion: string;
  readonly params: RuleParams;
  readonly analysis: RoomAnalysis;
  readonly results: readonly RuleResult[];
}

export function evaluateRoom(room: Room, params: RuleParams = DEFAULT_PARAMS): Evaluation {
  const analysis = analyzeRoom(room, params);
  const ctx: RuleContext = { room, analysis, params };
  return {
    rulesetId: RULESET.id,
    rulesetVersion: RULESET.version,
    params,
    analysis,
    results: RULESET.rules.flatMap((d) => d.evaluate(ctx)),
  };
}

/** Comptes par statut — volontairement SANS verdict global (PRD S07). */
export interface EvaluationSummary {
  readonly counts: Readonly<Record<RuleStatus, number>>;
  readonly technicalExportBlockers: readonly RuleResult[];
  readonly toVerify: readonly RuleResult[];
}

export function summarize(results: readonly RuleResult[]): EvaluationSummary {
  const counts: Record<RuleStatus, number> = { PASS: 0, FAIL: 0, UNKNOWN: 0, NOT_APPLICABLE: 0 };
  for (const x of results) counts[x.status]++;
  return {
    counts,
    technicalExportBlockers: results.filter((x) => x.severity === 'blocks_technical_export' && x.status !== 'PASS'),
    toVerify: results.filter((x) => x.status === 'FAIL' || x.status === 'UNKNOWN'),
  };
}
