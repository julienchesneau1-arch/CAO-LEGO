/**
 * Pont domaine → géométrie. Ne lit que des valeurs connues ; une inconnue reste null.
 */
import type { Room } from '@kitchenos/domain';
import { valueOrNull } from '@kitchenos/domain';
import { roomArea, traceSurvey, wallFrame, findSelfIntersection, perimeter } from '@kitchenos/geometry';
import type { AreaResult, SelfIntersection, TraceResult, WallFrame } from '@kitchenos/geometry';

export interface RuleParams {
  /** Écart de fermeture toléré (mm) — tolérance de sérialisation, pas de métré. H-12, validé par Julien le 2026-12-08. */
  readonly closureToleranceMm: number;
  /** Écart toléré sur la somme des angles (°). HYPOTHÈSE H-13. */
  readonly angleSumToleranceDeg: number;
  /** Si toutes les cotes de murs sont < seuil : saisie en cm suspectée. H-14, validé par Julien le 2026-12-08. */
  readonly unitSuspicionMaxWallMm: number;
  /** Mur < ratio × médiane et < seuil : unité suspecte. H-14, validé par Julien le 2026-12-08. */
  readonly unitOutlierRatio: number;
}

export const DEFAULT_PARAMS: RuleParams = Object.freeze({
  closureToleranceMm: 1,
  angleSumToleranceDeg: 0.01,
  unitSuspicionMaxWallMm: 1000,
  unitOutlierRatio: 0.125,
});

export interface RoomAnalysis {
  readonly trace: TraceResult;
  readonly area: AreaResult;
  /** Repère de chaque mur, ou null si non traçable (inconnue en amont). Indexé comme room.walls. */
  readonly frames: readonly (WallFrame | null)[];
  readonly selfIntersection: SelfIntersection | null;
  readonly perimeterMm: number | null;
}

export function analyzeRoom(room: Room, params: RuleParams = DEFAULT_PARAMS): RoomAnalysis {
  const segments = room.walls.map((w) => ({
    lengthMm: valueOrNull(w.lengthMm),
    interiorAngleDeg: valueOrNull(w.interiorAngleDeg),
  }));
  const trace = traceSurvey(segments, params.closureToleranceMm);
  const frames = room.walls.map((_, i) => {
    const a = trace.points[i];
    const b = trace.points[i + 1];
    return a && b ? wallFrame(a, b) : null;
  });
  const polygon = trace.status === 'closed' ? trace.points.slice(0, -1) : null;
  return {
    trace,
    area: roomArea(trace),
    frames,
    selfIntersection: polygon ? findSelfIntersection(polygon) : null,
    perimeterMm: polygon ? perimeter(polygon) : null,
  };
}
