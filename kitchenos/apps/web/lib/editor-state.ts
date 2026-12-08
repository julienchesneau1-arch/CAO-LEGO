/**
 * État de l'éditeur Room : réducteur PUR (horloge injectée par l'action) + historique
 * annuler/refaire. Chaque saisie produit une provenance `user_input` horodatée.
 */
import type {
  BudgetValue,
  Measured,
  Obstacle,
  ObstacleKind,
  Opening,
  OpeningType,
  ProjectContent,
  Provenance,
  SwingSpec,
  Wall,
} from '@kitchenos/domain';
import { known, presetWalls, provenance, unknown } from '@kitchenos/domain';
import type { PresetKind } from '@kitchenos/domain';

export const HISTORY_LIMIT = 100;

export interface EditorState {
  readonly content: ProjectContent;
  readonly past: readonly ProjectContent[];
  readonly future: readonly ProjectContent[];
  /** Regroupement des frappes successives d'un même champ en une seule entrée d'historique. */
  readonly lastEdit: { readonly key: string; readonly atMs: number } | null;
}

/** Fenêtre de regroupement des saisies d'un même champ (ms). */
export const COALESCE_MS = 1500;

/** Clé de regroupement : seules les saisies de valeur d'un même champ sont fusionnées. */
function coalesceKey(a: EditorAction): string | null {
  switch (a.type) {
    case 'rename': return 'rename';
    case 'wallLength': case 'wallAngle': return `${a.type}:${a.index}`;
    case 'ceiling': return 'ceiling';
    case 'openingNumber': case 'obstacleNumber': return `${a.type}:${a.id}:${a.field}`;
    case 'budget': return 'budget';
    default: return null;
  }
}

export type NumberField = 'offsetMm' | 'widthMm' | 'heightMm' | 'sillHeightMm';
export type ObstacleNumberField = 'offsetMm' | 'widthMm' | 'depthMm' | 'heightMm' | 'elevationMm';

export type EditorAction =
  | { type: 'load'; content: ProjectContent }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'rename'; name: string; at: string }
  | { type: 'preset'; kind: PresetKind; at: string }
  | { type: 'wallLength'; index: number; value: number | null; at: string }
  | { type: 'wallAngle'; index: number; value: number | null; at: string }
  | { type: 'addWall'; afterIndex: number; at: string }
  | { type: 'removeWall'; index: number }
  | { type: 'ceiling'; value: number | null; at: string }
  | { type: 'addOpening'; openingType: OpeningType; wallId: string; at: string }
  | { type: 'openingNumber'; id: string; field: NumberField; value: number | null; at: string }
  | { type: 'openingMeta'; id: string; patch: Partial<Pick<Opening, 'type' | 'wallId'>> }
  | { type: 'openingSwing'; id: string; value: SwingSpec | null; at: string }
  | { type: 'removeOpening'; id: string }
  | { type: 'addObstacle'; kind: ObstacleKind; wallId: string; at: string }
  | { type: 'obstacleNumber'; id: string; field: ObstacleNumberField; value: number | null; at: string }
  | { type: 'obstacleMeta'; id: string; patch: Partial<Pick<Obstacle, 'kind' | 'label' | 'mobility'>> & { wallId?: string } }
  | { type: 'removeObstacle'; id: string }
  | { type: 'addLevelChange'; description: string; heightMm: number | null; at: string }
  | { type: 'removeLevelChange'; id: string }
  | { type: 'budget'; value: BudgetValue | null; at: string };

const userP = (at: string): Provenance => provenance({ sourceType: 'user_input', enteredBy: 'client', enteredAt: at });
const m = <T>(v: T | null, at: string): Measured<T> => (v === null ? unknown('not_measured', userP(at)) : known(v, userP(at)));

/** Prochain identifiant libre `${prefix}${n}` — déterministe. */
export function nextId(prefix: string, taken: Iterable<string>): string {
  const set = new Set(taken);
  let n = 1;
  while (set.has(`${prefix}${n}`)) n++;
  return `${prefix}${n}`;
}

function allIds(c: ProjectContent): string[] {
  const r = c.room;
  return [r.id, ...r.walls.map((w) => w.id), ...r.openings.map((o) => o.id), ...r.obstacles.map((o) => o.id), ...r.levelChanges.map((l) => l.id), ...r.utilities.map((u) => u.id)];
}

function relabel(walls: readonly Wall[]): Wall[] {
  return walls.map((w, i) => ({ ...w, label: `Mur ${i + 1}` }));
}

function withRoom(c: ProjectContent, room: Partial<ProjectContent['room']>): ProjectContent {
  return { ...c, room: { ...c.room, ...room } };
}

/** Applique une modification de contenu ; `null` = aucune modification (pas d'entrée d'historique). */
function edit(c: ProjectContent, a: EditorAction): ProjectContent | null {
  const room = c.room;
  switch (a.type) {
    case 'rename':
      return { ...c, name: a.name };
    case 'preset': {
      // Remplace les murs ; supprime les éléments rattachés à des murs disparus (jamais réaffectés).
      const walls = presetWalls(a.kind, a.at);
      const ids = new Set(walls.map((w) => w.id));
      return withRoom(c, {
        walls,
        openings: room.openings.filter((o) => ids.has(o.wallId)),
        obstacles: room.obstacles.filter((o) => ids.has(o.placement.wallId)),
      });
    }
    case 'wallLength':
    case 'wallAngle': {
      if (!room.walls[a.index]) return null;
      return withRoom(c, {
        walls: room.walls.map((w, i) =>
          i !== a.index ? w : a.type === 'wallLength' ? { ...w, lengthMm: m(a.value, a.at) } : { ...w, interiorAngleDeg: m(a.value, a.at) },
        ),
      });
    }
    case 'addWall': {
      const id = nextId('w', allIds(c));
      const wall: Wall = { id, label: '', lengthMm: unknown('not_measured', userP(a.at)), interiorAngleDeg: unknown('not_measured', userP(a.at)) };
      const walls = [...room.walls];
      walls.splice(a.afterIndex + 1, 0, wall);
      return withRoom(c, { walls: relabel(walls) });
    }
    case 'removeWall': {
      const target = room.walls[a.index];
      if (!target || room.walls.length <= 3) return null;
      return withRoom(c, {
        walls: relabel(room.walls.filter((_, i) => i !== a.index)),
        openings: room.openings.filter((o) => o.wallId !== target.id),
        obstacles: room.obstacles.filter((o) => o.placement.wallId !== target.id),
      });
    }
    case 'ceiling':
      return withRoom(c, { ceilingHeightMm: m(a.value, a.at) });
    case 'addOpening': {
      const u = unknown('not_measured', userP(a.at));
      const o: Opening = { id: nextId(a.openingType === 'door' ? 'porte' : 'fenetre', allIds(c)), type: a.openingType, wallId: a.wallId, offsetMm: u, widthMm: u, heightMm: u, sillHeightMm: u, swing: u };
      return withRoom(c, { openings: [...room.openings, o] });
    }
    case 'openingNumber':
      return withRoom(c, { openings: room.openings.map((o) => (o.id === a.id ? { ...o, [a.field]: m(a.value, a.at) } : o)) });
    case 'openingMeta':
      return withRoom(c, { openings: room.openings.map((o) => (o.id === a.id ? { ...o, ...a.patch } : o)) });
    case 'openingSwing':
      return withRoom(c, { openings: room.openings.map((o) => (o.id === a.id ? { ...o, swing: m(a.value, a.at) } : o)) });
    case 'removeOpening':
      return withRoom(c, { openings: room.openings.filter((o) => o.id !== a.id) });
    case 'addObstacle': {
      const u = unknown('not_measured', userP(a.at));
      const ob: Obstacle = {
        id: nextId('elem', allIds(c)), kind: a.kind, label: OBSTACLE_LABELS[a.kind], placement: { mode: 'wall', wallId: a.wallId, offsetMm: u },
        widthMm: u, depthMm: u, heightMm: u, elevationMm: u, mobility: 'unknown', state: 'existing',
      };
      return withRoom(c, { obstacles: [...room.obstacles, ob] });
    }
    case 'obstacleNumber':
      return withRoom(c, {
        obstacles: room.obstacles.map((o) => {
          if (o.id !== a.id) return o;
          if (a.field === 'offsetMm') return { ...o, placement: { ...o.placement, offsetMm: m(a.value, a.at) } };
          return { ...o, [a.field]: m(a.value, a.at) };
        }),
      });
    case 'obstacleMeta':
      return withRoom(c, {
        obstacles: room.obstacles.map((o) => {
          if (o.id !== a.id) return o;
          const { wallId, ...rest } = a.patch;
          return { ...o, ...rest, ...(wallId !== undefined ? { placement: { ...o.placement, wallId } } : {}) };
        }),
      });
    case 'removeObstacle':
      return withRoom(c, { obstacles: room.obstacles.filter((o) => o.id !== a.id) });
    case 'addLevelChange':
      return withRoom(c, {
        levelChanges: [...room.levelChanges, { id: nextId('niveau', allIds(c)), description: a.description || 'Changement de niveau', heightDifferenceMm: m(a.heightMm, a.at) }],
      });
    case 'removeLevelChange':
      return withRoom(c, { levelChanges: room.levelChanges.filter((l) => l.id !== a.id) });
    case 'budget':
      return { ...c, budget: { ...c.budget, envelope: a.value === null ? unknown('client_does_not_know', userP(a.at)) : known(a.value, userP(a.at)) } };
    default:
      return null;
  }
}

export const OBSTACLE_LABELS: Record<ObstacleKind, string> = {
  radiator: 'Radiateur',
  column: 'Poteau',
  boiler: 'Chaudière',
  duct: 'Gaine',
  meter: 'Compteur',
  existing_sink: 'Évier existant',
  other: 'Autre élément',
};

export function initialState(content: ProjectContent): EditorState {
  return { content, past: [], future: [], lastEdit: null };
}

export function reducer(s: EditorState, a: EditorAction): EditorState {
  switch (a.type) {
    case 'load':
      return initialState(a.content);
    case 'undo': {
      const prev = s.past[s.past.length - 1];
      return prev ? { content: prev, past: s.past.slice(0, -1), future: [s.content, ...s.future], lastEdit: null } : s;
    }
    case 'redo': {
      const [next, ...rest] = s.future;
      return next ? { content: next, past: [...s.past, s.content].slice(-HISTORY_LIMIT), future: rest, lastEdit: null } : s;
    }
    default: {
      const next = edit(s.content, a);
      if (next === null) return s;
      const key = coalesceKey(a);
      const atMs = 'at' in a ? Date.parse(a.at) : Number.NaN;
      const lastEdit = key !== null && Number.isFinite(atMs) ? { key, atMs } : null;
      if (lastEdit && s.lastEdit && s.lastEdit.key === key && atMs - s.lastEdit.atMs >= 0 && atMs - s.lastEdit.atMs < COALESCE_MS) {
        return { content: next, past: s.past, future: [], lastEdit };
      }
      return { content: next, past: [...s.past, s.content].slice(-HISTORY_LIMIT), future: [], lastEdit };
    }
  }
}
