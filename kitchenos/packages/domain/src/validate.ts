/**
 * Validation structurelle du contenu projet (frontière d'entrée : import JSON, stockage local,
 * future API). Une erreur ici = 422. Les contradictions géométriques (fermeture, ouverture
 * hors mur…) ne sont PAS des erreurs de schéma : elles relèvent du moteur de règles.
 */
import { SCHEMA_VERSION } from './model';
import type { ProjectContent } from './model';

export interface Issue {
  readonly path: string;
  readonly code: string;
  readonly message: string;
}

export type ParseResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly issues: readonly Issue[] };

/** Bornes de sanité de saisie (pas des règles métier) : rejettent des valeurs physiquement absurdes. */
export const LIMITS = {
  maxWalls: 64,
  minWalls: 3,
  maxLengthMm: 100_000,
  maxHeightMm: 10_000,
  maxNameLength: 200,
  maxEntities: 200,
} as const;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

const SOURCE_TYPES = ['user_input', 'preset_assumption', 'fixture_synthetic', 'file_reference'];
const ENTERED_BY = ['client', 'concepteur', 'system', 'fixture'];
const VERIF = ['declared', 'verified_by_professional', 'contested'];
const UNKNOWN_REASONS = ['not_measured', 'client_does_not_know', 'not_yet_asked', 'contested'];
const OPENING_TYPES = ['door', 'window', 'french_window', 'passage'];
const SWING_SIDES = ['into_room', 'out_of_room', 'sliding', 'none'];
const HINGES = ['wall_start', 'wall_end', 'na'];
const OBSTACLE_KINDS = ['radiator', 'column', 'boiler', 'duct', 'meter', 'existing_sink', 'other'];
const MOBILITY = ['fixed', 'movable', 'unknown'];
const UTILITY_KINDS = ['water_supply', 'drain', 'electric', 'gas', 'ventilation'];
const TAX = ['TTC', 'HT'];
const SCOPE = ['furniture', 'appliances', 'sink_tap', 'worktop', 'installation', 'delivery', 'other_works'];
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;

class V {
  readonly issues: Issue[] = [];
  readonly ids = new Set<string>();
  err(path: string, code: string, message: string): void {
    this.issues.push({ path, code, message });
  }
  str(o: Obj, k: string, path: string, max: number = LIMITS.maxNameLength): void {
    const v = o[k];
    if (typeof v !== 'string') this.err(`${path}.${k}`, 'type', 'chaîne attendue');
    else if (v.length > max) this.err(`${path}.${k}`, 'too_long', `> ${max} caractères`);
  }
  oneOf(o: Obj, k: string, allowed: readonly string[], path: string): void {
    if (typeof o[k] !== 'string' || !allowed.includes(o[k] as string)) {
      this.err(`${path}.${k}`, 'enum', `valeur attendue parmi ${allowed.join('|')}`);
    }
  }
  id(o: Obj, path: string): string | null {
    const v = o['id'];
    if (typeof v !== 'string' || v.length === 0 || v.length > 64 || !/^[A-Za-z0-9_-]+$/.test(v)) {
      this.err(`${path}.id`, 'id', 'identifiant [A-Za-z0-9_-]{1,64} attendu');
      return null;
    }
    if (this.ids.has(v)) this.err(`${path}.id`, 'duplicate_id', `identifiant « ${v} » dupliqué`);
    this.ids.add(v);
    return v;
  }
  provenance(v: unknown, path: string): void {
    if (!isObj(v)) return this.err(path, 'type', 'provenance attendue');
    this.oneOf(v, 'sourceType', SOURCE_TYPES, path);
    this.oneOf(v, 'enteredBy', ENTERED_BY, path);
    this.oneOf(v, 'verificationStatus', VERIF, path);
    if (!(v['sourceRef'] === null || typeof v['sourceRef'] === 'string')) {
      this.err(`${path}.sourceRef`, 'type', 'chaîne ou null attendu');
    }
    if (typeof v['enteredAt'] !== 'string' || !ISO_RE.test(v['enteredAt'] as string)) {
      this.err(`${path}.enteredAt`, 'datetime', 'date ISO-8601 UTC attendue');
    }
  }
  /** Mesure générique : `check` valide la valeur connue. */
  measured(v: unknown, path: string, check: (value: unknown, p: string) => void): void {
    if (!isObj(v)) return this.err(path, 'type', 'mesure {kind,…} attendue');
    this.provenance(v['provenance'], `${path}.provenance`);
    if (v['kind'] === 'known') {
      if (!('value' in v)) return this.err(`${path}.value`, 'missing', 'valeur absente');
      check(v['value'], `${path}.value`);
    } else if (v['kind'] === 'unknown') {
      if ('value' in v) this.err(`${path}.value`, 'unknown_with_value', 'une inconnue ne porte pas de valeur');
      this.oneOf(v, 'unknownReason', UNKNOWN_REASONS, path);
    } else {
      this.err(`${path}.kind`, 'enum', 'known|unknown attendu');
    }
  }
  intMm(min: number, max: number) {
    return (value: unknown, p: string): void => {
      if (typeof value !== 'number' || !Number.isSafeInteger(value)) this.err(p, 'integer_mm', 'entier (mm) attendu');
      else if (value < min || value > max) this.err(p, 'range', `hors bornes [${min};${max}] mm`);
    };
  }
}

export function parseProjectContent(input: unknown): ParseResult<ProjectContent> {
  const v = new V();
  if (!isObj(input)) return { ok: false, issues: [{ path: '$', code: 'type', message: 'objet attendu' }] };
  if (input['schemaVersion'] !== SCHEMA_VERSION) {
    v.err('$.schemaVersion', 'schema_version', `version ${SCHEMA_VERSION} attendue`);
  }
  v.str(input, 'name', '$');
  const room = input['room'];
  const wallIds = new Set<string>();
  if (!isObj(room)) {
    v.err('$.room', 'type', 'pièce attendue');
  } else {
    v.id(room, '$.room');
    v.str(room, 'name', '$.room');
    const walls = room['walls'];
    if (!Array.isArray(walls)) v.err('$.room.walls', 'type', 'liste attendue');
    else {
      if (walls.length < LIMITS.minWalls || walls.length > LIMITS.maxWalls) {
        v.err('$.room.walls', 'count', `${LIMITS.minWalls} à ${LIMITS.maxWalls} murs attendus`);
      }
      walls.forEach((w, i) => {
        const p = `$.room.walls[${i}]`;
        if (!isObj(w)) return v.err(p, 'type', 'mur attendu');
        const id = v.id(w, p);
        if (id) wallIds.add(id);
        v.str(w, 'label', p);
        v.measured(w['lengthMm'], `${p}.lengthMm`, v.intMm(1, LIMITS.maxLengthMm));
        v.measured(w['interiorAngleDeg'], `${p}.interiorAngleDeg`, (a, ap) => {
          if (typeof a !== 'number' || !Number.isFinite(a) || a <= 0 || a >= 360) v.err(ap, 'angle', 'angle ]0;360[ attendu');
          else if (a === 180) v.err(ap, 'angle_flat', '180° : deux murs alignés = un seul mur');
        });
      });
    }
    v.measured(room['ceilingHeightMm'], '$.room.ceilingHeightMm', v.intMm(1, LIMITS.maxHeightMm));
    const list = (k: string): unknown[] => {
      const a = room[k];
      if (!Array.isArray(a)) {
        v.err(`$.room.${k}`, 'type', 'liste attendue');
        return [];
      }
      if (a.length > LIMITS.maxEntities) v.err(`$.room.${k}`, 'count', `> ${LIMITS.maxEntities}`);
      return a;
    };
    const wallRef = (o: Obj, p: string): void => {
      if (typeof o['wallId'] !== 'string' || !wallIds.has(o['wallId'] as string)) {
        v.err(`${p}.wallId`, 'dangling_wall', 'mur référencé inexistant');
      }
    };
    list('openings').forEach((o, i) => {
      const p = `$.room.openings[${i}]`;
      if (!isObj(o)) return v.err(p, 'type', 'ouverture attendue');
      v.id(o, p);
      v.oneOf(o, 'type', OPENING_TYPES, p);
      wallRef(o, p);
      v.measured(o['offsetMm'], `${p}.offsetMm`, v.intMm(0, LIMITS.maxLengthMm));
      v.measured(o['widthMm'], `${p}.widthMm`, v.intMm(1, LIMITS.maxLengthMm));
      v.measured(o['heightMm'], `${p}.heightMm`, v.intMm(1, LIMITS.maxHeightMm));
      v.measured(o['sillHeightMm'], `${p}.sillHeightMm`, v.intMm(0, LIMITS.maxHeightMm));
      v.measured(o['swing'], `${p}.swing`, (s, sp) => {
        if (!isObj(s)) return v.err(sp, 'type', 'sens attendu');
        v.oneOf(s, 'side', SWING_SIDES, sp);
        v.oneOf(s, 'hinge', HINGES, sp);
      });
    });
    list('obstacles').forEach((o, i) => {
      const p = `$.room.obstacles[${i}]`;
      if (!isObj(o)) return v.err(p, 'type', 'obstacle attendu');
      v.id(o, p);
      v.oneOf(o, 'kind', OBSTACLE_KINDS, p);
      v.str(o, 'label', p);
      v.oneOf(o, 'mobility', MOBILITY, p);
      v.oneOf(o, 'state', ['existing', 'projected'], p);
      const pl = o['placement'];
      if (!isObj(pl) || pl['mode'] !== 'wall') v.err(`${p}.placement`, 'placement', 'placement {mode:"wall"} attendu');
      else {
        wallRef(pl, `${p}.placement`);
        v.measured(pl['offsetMm'], `${p}.placement.offsetMm`, v.intMm(0, LIMITS.maxLengthMm));
      }
      v.measured(o['widthMm'], `${p}.widthMm`, v.intMm(1, LIMITS.maxLengthMm));
      v.measured(o['depthMm'], `${p}.depthMm`, v.intMm(1, LIMITS.maxLengthMm));
      v.measured(o['heightMm'], `${p}.heightMm`, v.intMm(1, LIMITS.maxHeightMm));
      v.measured(o['elevationMm'], `${p}.elevationMm`, v.intMm(0, LIMITS.maxHeightMm));
    });
    list('utilities').forEach((u, i) => {
      const p = `$.room.utilities[${i}]`;
      if (!isObj(u)) return v.err(p, 'type', 'réseau attendu');
      v.id(u, p);
      v.oneOf(u, 'kind', UTILITY_KINDS, p);
      v.measured(u['location'], `${p}.location`, (loc, lp) => {
        if (!isObj(loc)) return v.err(lp, 'type', 'position attendue');
        wallRef(loc, lp);
        v.intMm(0, LIMITS.maxLengthMm)(loc['offsetMm'], `${lp}.offsetMm`);
      });
    });
    list('levelChanges').forEach((l, i) => {
      const p = `$.room.levelChanges[${i}]`;
      if (!isObj(l)) return v.err(p, 'type', 'changement de niveau attendu');
      v.id(l, p);
      v.str(l, 'description', p, 500);
      v.measured(l['heightDifferenceMm'], `${p}.heightDifferenceMm`, v.intMm(1, 2_000));
    });
  }
  const budget = input['budget'];
  if (!isObj(budget)) v.err('$.budget', 'type', 'budget attendu');
  else {
    v.measured(budget['envelope'], '$.budget.envelope', (b, bp) => {
      if (!isObj(b)) return v.err(bp, 'type', 'enveloppe attendue');
      v.oneOf(b, 'taxBasis', TAX, bp);
      const cents = (k: string): number | null => {
        const c = b[k];
        if (typeof c !== 'number' || !Number.isSafeInteger(c) || c < 0) {
          v.err(`${bp}.${k}`, 'cents', 'centimes entiers ≥ 0 attendus');
          return null;
        }
        return c;
      };
      if (b['mode'] === 'amount') cents('amountCents');
      else if (b['mode'] === 'range') {
        const lo = cents('minCents');
        const hi = cents('maxCents');
        if (lo !== null && hi !== null && lo > hi) v.err(bp, 'range_order', 'min > max');
      } else v.err(`${bp}.mode`, 'enum', 'amount|range attendu');
    });
    const scope = budget['scopeIncluded'];
    if (!Array.isArray(scope) || !scope.every((s) => typeof s === 'string' && SCOPE.includes(s))) {
      v.err('$.budget.scopeIncluded', 'enum', `liste parmi ${SCOPE.join('|')} attendue`);
    } else if (new Set(scope).size !== scope.length) {
      v.err('$.budget.scopeIncluded', 'duplicate', 'poste dupliqué');
    }
  }
  if (v.issues.length > 0) return { ok: false, issues: v.issues };
  return { ok: true, value: input as unknown as ProjectContent };
}
