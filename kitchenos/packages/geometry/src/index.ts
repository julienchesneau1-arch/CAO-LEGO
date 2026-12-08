/**
 * @kitchenos/geometry — noyau géométrique pur.
 *
 * Invariants (contrat ADR-001 §4) :
 * - Aucune dépendance (ni framework, ni domaine) : vérifié par test d'architecture.
 * - Unités : millimètres. Repère plan local cartésien, x vers la droite, y vers le haut
 *   (vue de dessus). Polygone de pièce parcouru dans le sens trigonométrique (CCW),
 *   intérieur à GAUCHE de chaque mur.
 * - Aucune correction silencieuse : les fonctions mesurent et rapportent, jamais n'ajustent.
 * - Une inconnue (null) n'est jamais remplacée par 0.
 */

export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

export const vec = (x: number, y: number): Vec2 => ({ x, y });
export const add = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a: Vec2, k: number): Vec2 => ({ x: a.x * k, y: a.y * k });
export const dot = (a: Vec2, b: Vec2): number => a.x * b.x + a.y * b.y;
export const cross = (a: Vec2, b: Vec2): number => a.x * b.y - a.y * b.x;
export const length = (a: Vec2): number => Math.hypot(a.x, a.y);
export const distance = (a: Vec2, b: Vec2): number => length(sub(a, b));

const DEG = Math.PI / 180;

/** Direction unitaire pour un cap en degrés (0° = +x, sens trigonométrique). */
export function headingVector(headingDeg: number): Vec2 {
  // Valeurs exactes aux multiples de 90° : évite cos(90°)=6e-17 qui polluerait les écarts.
  const h = ((headingDeg % 360) + 360) % 360;
  if (h === 0) return vec(1, 0);
  if (h === 90) return vec(0, 1);
  if (h === 180) return vec(-1, 0);
  if (h === 270) return vec(0, -1);
  return vec(Math.cos(h * DEG), Math.sin(h * DEG));
}

/* ------------------------------------------------------------------ */
/* Relevé (survey) → tracé                                             */
/* ------------------------------------------------------------------ */

/** Un segment de relevé : longueur mesurée et angle intérieur au sommet de FIN du mur. */
export interface SurveySegment {
  readonly lengthMm: number | null;
  /** Angle intérieur (degrés) entre ce mur et le suivant, mesuré côté pièce. ]0;360[ \ {180}. */
  readonly interiorAngleDeg: number | null;
}

export type TraceStatus = 'closed' | 'not_closed' | 'incomplete' | 'empty';

export interface TraceResult {
  readonly status: TraceStatus;
  /**
   * Sommets tracés. Pour un relevé complet de n murs : n+1 points (le dernier est le point
   * d'arrivée du dernier mur ; il coïncide avec le premier seulement si le relevé ferme).
   * Pour un relevé incomplet : points jusqu'à la première inconnue (exclue).
   */
  readonly points: readonly Vec2[];
  /** Vecteur d'écart de fermeture (arrivée − départ), null si incomplet. */
  readonly closureError: Vec2 | null;
  readonly closureErrorMm: number | null;
  /** Somme des angles intérieurs − (n−2)×180, null si un angle est inconnu. */
  readonly angleSumErrorDeg: number | null;
  /** Index du premier mur dont la longueur ou l'angle requis est inconnu. */
  readonly firstUnknownIndex: number | null;
}

/**
 * Trace un relevé mur par mur. Départ (0,0), premier mur selon +x.
 * Cap du mur i+1 = cap du mur i + (180 − angleIntérieur_i).
 * Complexité O(n).
 */
export function traceSurvey(
  segments: readonly SurveySegment[],
  closureToleranceMm: number,
): TraceResult {
  const n = segments.length;
  if (n === 0) {
    return {
      status: 'empty',
      points: [],
      closureError: null,
      closureErrorMm: null,
      angleSumErrorDeg: null,
      firstUnknownIndex: null,
    };
  }
  const points: Vec2[] = [vec(0, 0)];
  let heading = 0;
  let firstUnknownIndex: number | null = null;
  let angleSum = 0;
  let anglesKnown = true;
  for (let i = 0; i < n; i++) {
    const s = segments[i]!;
    if (s.interiorAngleDeg === null) anglesKnown = false;
    else angleSum += s.interiorAngleDeg;
    if (firstUnknownIndex !== null) continue;
    if (s.lengthMm === null) {
      firstUnknownIndex = i;
      continue;
    }
    const start = points[points.length - 1]!;
    points.push(add(start, scale(headingVector(heading), s.lengthMm)));
    // L'angle au sommet de fin n'est requis que s'il existe un mur suivant à tracer.
    if (i < n - 1) {
      if (s.interiorAngleDeg === null) {
        firstUnknownIndex = i + 1;
        continue;
      }
      heading += 180 - s.interiorAngleDeg;
    }
  }
  const angleSumErrorDeg = anglesKnown ? angleSum - (n - 2) * 180 : null;
  if (firstUnknownIndex !== null) {
    return {
      status: 'incomplete',
      points,
      closureError: null,
      closureErrorMm: null,
      angleSumErrorDeg,
      firstUnknownIndex,
    };
  }
  const end = points[points.length - 1]!;
  const closureError = sub(end, points[0]!);
  const closureErrorMm = length(closureError);
  return {
    status: closureErrorMm <= closureToleranceMm ? 'closed' : 'not_closed',
    points,
    closureError,
    closureErrorMm,
    angleSumErrorDeg,
    firstUnknownIndex: null,
  };
}

/**
 * Inverse de traceSurvey pour un polygone CCW : longueurs et angles intérieurs.
 * Outil de construction de fixtures et de tests de propriété — jamais utilisé pour
 * « compléter » un relevé utilisateur.
 */
export function surveyFromPolygon(vertices: readonly Vec2[]): SurveySegment[] {
  const n = vertices.length;
  const out: SurveySegment[] = [];
  for (let i = 0; i < n; i++) {
    const a = vertices[i]!;
    const b = vertices[(i + 1) % n]!;
    const c = vertices[(i + 2) % n]!;
    const d1 = sub(b, a);
    const d2 = sub(c, b);
    const turnDeg = Math.atan2(cross(d1, d2), dot(d1, d2)) / DEG; // ]-180;180]
    out.push({ lengthMm: length(d1), interiorAngleDeg: 180 - turnDeg });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Polygones                                                           */
/* ------------------------------------------------------------------ */

/** Aire signée (shoelace), mm². Positive si CCW. O(n). */
export function signedArea(vertices: readonly Vec2[]): number {
  const n = vertices.length;
  let s = 0;
  for (let i = 0; i < n; i++) {
    const a = vertices[i]!;
    const b = vertices[(i + 1) % n]!;
    s += a.x * b.y - b.x * a.y;
  }
  return s / 2;
}

export function perimeter(vertices: readonly Vec2[]): number {
  let p = 0;
  for (let i = 0; i < vertices.length; i++) {
    p += distance(vertices[i]!, vertices[(i + 1) % vertices.length]!);
  }
  return p;
}

/** Tolérance d'orientation relative : absorbe le bruit flottant des caps non multiples de 90°. */
const REL_EPS = 1e-9;

function orient(a: Vec2, b: Vec2, c: Vec2): -1 | 0 | 1 {
  const v = cross(sub(b, a), sub(c, a));
  const scaleRef = Math.max(1, Math.abs(b.x - a.x) + Math.abs(b.y - a.y)) *
    Math.max(1, Math.abs(c.x - a.x) + Math.abs(c.y - a.y));
  if (Math.abs(v) <= REL_EPS * scaleRef) return 0;
  return v > 0 ? 1 : -1;
}

function onSegment(a: Vec2, b: Vec2, p: Vec2): boolean {
  return (
    Math.min(a.x, b.x) - REL_EPS <= p.x && p.x <= Math.max(a.x, b.x) + REL_EPS &&
    Math.min(a.y, b.y) - REL_EPS <= p.y && p.y <= Math.max(a.y, b.y) + REL_EPS
  );
}

/** Intersection fermée de deux segments (contact inclus). */
export function segmentsIntersect(p1: Vec2, p2: Vec2, q1: Vec2, q2: Vec2): boolean {
  const o1 = orient(p1, p2, q1);
  const o2 = orient(p1, p2, q2);
  const o3 = orient(q1, q2, p1);
  const o4 = orient(q1, q2, p2);
  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && onSegment(p1, p2, q1)) return true;
  if (o2 === 0 && onSegment(p1, p2, q2)) return true;
  if (o3 === 0 && onSegment(q1, q2, p1)) return true;
  if (o4 === 0 && onSegment(q1, q2, p2)) return true;
  return false;
}

export interface SelfIntersection {
  readonly edgeA: number;
  readonly edgeB: number;
}

/**
 * Détecte la première auto-intersection d'un polygone fermé (arêtes non adjacentes qui se
 * touchent, ou arêtes adjacentes qui se replient l'une sur l'autre).
 * Complexité O(n²) — assumée : n = nombre de murs d'une pièce, borné (MAX_WALLS = 64),
 * soit ≤ 2 016 paires. Un balayage O(n log n) (Bentley–Ottmann) n'apporte rien à cette échelle.
 */
export const MAX_WALLS = 64;

export function findSelfIntersection(vertices: readonly Vec2[]): SelfIntersection | null {
  const n = vertices.length;
  if (n < 3) return null;
  if (n > MAX_WALLS) throw new RangeError(`Polygone de ${n} sommets > MAX_WALLS=${MAX_WALLS}`);
  for (let i = 0; i < n; i++) {
    const a1 = vertices[i]!;
    const a2 = vertices[(i + 1) % n]!;
    for (let j = i + 1; j < n; j++) {
      const b1 = vertices[j]!;
      const b2 = vertices[(j + 1) % n]!;
      const adjacent = j === i + 1 || (i === 0 && j === n - 1);
      if (adjacent) {
        // Repli : le sommet partagé n'est pas une intersection, un recouvrement colinéaire l'est.
        const shared = j === i + 1 ? a2 : a1;
        const otherA = j === i + 1 ? a1 : a2;
        const otherB = j === i + 1 ? b2 : b1;
        if (
          orient(otherA, shared, otherB) === 0 &&
          dot(sub(otherA, shared), sub(otherB, shared)) > 0
        ) {
          return { edgeA: i, edgeB: j };
        }
        continue;
      }
      if (segmentsIntersect(a1, a2, b1, b2)) return { edgeA: i, edgeB: j };
    }
  }
  return null;
}

export type AreaResult =
  | { readonly ok: true; readonly areaMm2: number }
  | { readonly ok: false; readonly reason: 'not_closed' | 'self_intersecting' | 'degenerate' | 'clockwise' };

/**
 * Aire d'une pièce à partir d'un tracé. Refuse (jamais d'estimation) si le tracé n'est pas
 * fermé, s'auto-intersecte, est dégénéré ou parcouru dans le sens horaire (convention violée).
 */
export function roomArea(trace: TraceResult): AreaResult {
  if (trace.status !== 'closed') return { ok: false, reason: 'not_closed' };
  const poly = trace.points.slice(0, -1);
  if (poly.length < 3) return { ok: false, reason: 'degenerate' };
  if (findSelfIntersection(poly) !== null) return { ok: false, reason: 'self_intersecting' };
  const a = signedArea(poly);
  if (Math.abs(a) < 1) return { ok: false, reason: 'degenerate' };
  if (a < 0) return { ok: false, reason: 'clockwise' };
  return { ok: true, areaMm2: a };
}

/* ------------------------------------------------------------------ */
/* Placement sur un mur                                                */
/* ------------------------------------------------------------------ */

export interface WallFrame {
  readonly start: Vec2;
  readonly end: Vec2;
  /** Direction unitaire start→end. */
  readonly dir: Vec2;
  /** Normale unitaire vers l'intérieur de la pièce (gauche, polygone CCW). */
  readonly inward: Vec2;
  readonly lengthMm: number;
}

export function wallFrame(start: Vec2, end: Vec2): WallFrame {
  const d = sub(end, start);
  const L = length(d);
  const dir = L === 0 ? vec(1, 0) : scale(d, 1 / L);
  return { start, end, dir, inward: vec(-dir.y, dir.x), lengthMm: L };
}

export type SpanPlacement =
  | { readonly ok: true; readonly from: Vec2; readonly to: Vec2 }
  | {
      readonly ok: false;
      readonly reason: 'negative_offset' | 'exceeds_wall' | 'non_positive_width';
      /** Dépassement mesuré (mm) au-delà de l'extrémité du mur. */
      readonly overflowMm: number;
    };

/**
 * Place un intervalle [offset ; offset+width] le long d'un mur, depuis son sommet de départ.
 * Rejette — sans le raccourcir — tout intervalle qui sort du mur. Tolérance : 0 mm
 * (les deux valeurs sont des entiers saisis).
 */
export function placeSpanOnWall(frame: WallFrame, offsetMm: number, widthMm: number): SpanPlacement {
  if (widthMm <= 0) return { ok: false, reason: 'non_positive_width', overflowMm: 0 };
  if (offsetMm < 0) return { ok: false, reason: 'negative_offset', overflowMm: -offsetMm };
  const endOffset = offsetMm + widthMm;
  if (endOffset > frame.lengthMm + 1e-6) {
    return { ok: false, reason: 'exceeds_wall', overflowMm: endOffset - frame.lengthMm };
  }
  return {
    ok: true,
    from: add(frame.start, scale(frame.dir, offsetMm)),
    to: add(frame.start, scale(frame.dir, endOffset)),
  };
}

/** Rectangle adossé au mur, côté intérieur : [offset ; offset+width] × [0 ; depth]. CCW. */
export function wallRectangle(frame: WallFrame, offsetMm: number, widthMm: number, depthMm: number): Vec2[] {
  const a = add(frame.start, scale(frame.dir, offsetMm));
  const b = add(a, scale(frame.dir, widthMm));
  const c = add(b, scale(frame.inward, depthMm));
  const d = add(a, scale(frame.inward, depthMm));
  return [a, b, c, d];
}

/** Recouvrement strict de deux intervalles 1D (contact bord à bord = pas de recouvrement). */
export function intervalsOverlap(a0: number, a1: number, b0: number, b1: number): number {
  return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
}

/* ------------------------------------------------------------------ */
/* Collisions (polygones convexes, théorème de l'axe séparateur)       */
/* ------------------------------------------------------------------ */

function project(poly: readonly Vec2[], axis: Vec2): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const p of poly) {
    const v = dot(p, axis);
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return [min, max];
}

/**
 * Pénétration minimale (mm) entre deux polygones convexes ; 0 si séparés ou simplement en
 * contact. O(n·m) avec n, m = nombre de sommets (4 pour un module).
 */
export function convexPenetrationMm(a: readonly Vec2[], b: readonly Vec2[]): number {
  let minOverlap = Infinity;
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const e = sub(poly[(i + 1) % poly.length]!, poly[i]!);
      const L = length(e);
      if (L === 0) continue;
      const axis = vec(-e.y / L, e.x / L);
      const [a0, a1] = project(a, axis);
      const [b0, b1] = project(b, axis);
      const o = Math.min(a1, b1) - Math.max(a0, b0);
      if (o <= 1e-9) return 0;
      if (o < minOverlap) minOverlap = o;
    }
  }
  return minOverlap === Infinity ? 0 : minOverlap;
}

/** Transformation rigide (rotation autour de l'origine puis translation). */
export function rigid(p: Vec2, angleDeg: number, t: Vec2): Vec2 {
  const c = Math.cos(angleDeg * DEG);
  const s = Math.sin(angleDeg * DEG);
  return vec(p.x * c - p.y * s + t.x, p.x * s + p.y * c + t.y);
}
