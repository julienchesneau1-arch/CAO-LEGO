/**
 * Fixtures SYNTHÉTIQUES (données fictives, PRD V2 §2). Aucune donnée client réelle.
 * Toutes les valeurs portent la provenance `fixture_synthetic` et une référence `fixture:<id>`.
 * Les cas sont dérivés des tests T01–T07, A05, A07, M02-04 du PRD.
 */
import type {
  BudgetDeclaration,
  Measured,
  Obstacle,
  Opening,
  ProjectContent,
  Room,
  SwingSpec,
  Wall,
} from '@kitchenos/domain';
import { known, provenance, SCHEMA_VERSION, unknown } from '@kitchenos/domain';
import { surveyFromPolygon, vec } from '@kitchenos/geometry';
import type { Vec2 } from '@kitchenos/geometry';

export const FIXTURE_TIME = '2026-12-08T00:00:00.000Z';

const fp = (id: string) =>
  provenance({ sourceType: 'fixture_synthetic', sourceRef: `fixture:${id}`, enteredBy: 'fixture', enteredAt: FIXTURE_TIME });
const k = <T>(id: string, v: T): Measured<T> => known(v, fp(id));
const u = (id: string): Measured<never> => unknown('not_measured', fp(id));

function walls(id: string, lengths: readonly number[], angles: readonly number[]): Wall[] {
  return lengths.map((L, i) => ({
    id: `w${i + 1}`,
    label: `Mur ${i + 1}`,
    lengthMm: k(id, L),
    interiorAngleDeg: k(id, angles[i]!),
  }));
}

/** Murs à partir de sommets CCW : longueurs entières ; angles en flottant pleine précision. */
function wallsFromVertices(id: string, vertices: readonly Vec2[]): Wall[] {
  return surveyFromPolygon(vertices).map((s, i) => ({
    id: `w${i + 1}`,
    label: `Mur ${i + 1}`,
    lengthMm: k(id, Math.round(s.lengthMm!)),
    interiorAngleDeg: k(id, s.interiorAngleDeg!),
  }));
}

function room(id: string, w: Wall[], extra: Partial<Room> = {}): Room {
  return {
    id: `room-${id}`,
    name: `Cuisine fictive ${id}`,
    walls: w,
    ceilingHeightMm: k(id, 2500),
    openings: [],
    obstacles: [],
    utilities: [],
    levelChanges: [],
    ...extra,
  };
}

const swing = (side: SwingSpec['side'], hinge: SwingSpec['hinge']): SwingSpec => ({ side, hinge });

function opening(id: string, o: Partial<Opening> & Pick<Opening, 'id' | 'type' | 'wallId'>): Opening {
  return {
    offsetMm: k(id, 500),
    widthMm: k(id, 830),
    heightMm: k(id, 2040),
    sillHeightMm: k(id, 0),
    swing: k(id, swing('into_room', 'wall_start')),
    ...o,
  };
}

export const budgetUnknown = (id: string): BudgetDeclaration => ({ envelope: unknown('client_does_not_know', fp(id)), scopeIncluded: [] });
export const budgetAmount = (id: string, eur: number): BudgetDeclaration => ({
  envelope: k(id, { mode: 'amount', amountCents: eur * 100, taxBasis: 'TTC' }),
  scopeIncluded: ['furniture', 'appliances', 'worktop'],
});

export function content(id: string, r: Room, budget: BudgetDeclaration = budgetUnknown(id)): ProjectContent {
  return { schemaVersion: SCHEMA_VERSION, name: `Projet fictif ${id}`, room: r, budget };
}

/* ------------------------------ Pièces ------------------------------ */

/** F01 — T01 : rectangle 4000×3000, porte + fenêtre, tout renseigné. */
export const F01_RECT = room('F01', walls('F01', [4000, 3000, 4000, 3000], [90, 90, 90, 90]), {
  openings: [
    opening('F01', { id: 'door1', type: 'door', wallId: 'w3', offsetMm: k('F01', 300), widthMm: k('F01', 830) }),
    opening('F01', {
      id: 'win1', type: 'window', wallId: 'w1', offsetMm: k('F01', 1500), widthMm: k('F01', 1200),
      heightMm: k('F01', 1150), sillHeightMm: k('F01', 1050), swing: k('F01', swing('into_room', 'wall_end')),
    }),
  ],
});

/** F02 — T02 : L fermé. Aire attendue (calcul indépendant) : 4000×1500 + 2000×1500 = 9 000 000 mm². */
export const F02_L = room('F02', walls('F02', [4000, 1500, 2000, 1500, 2000, 3000], [90, 90, 270, 90, 90, 90]));

/** F03 — T04 : L dont le mur gauche mesure 3200 alors que 1500 + 1850 = 3350 → écart 150 mm. */
export const F03_L_GAP = room('F03', walls('F03', [4000, 1500, 2000, 1850, 2000, 3200], [90, 90, 270, 90, 90, 90]));

/** F04 — trapèze à mur biais (triplet 7-24-25) : angles non droits, longueurs entières exactes. */
export const F04_TRAPEZOID_VERTICES: readonly Vec2[] = [vec(0, 0), vec(4000, 0), vec(4000, 2400), vec(700, 2400)];
export const F04_TRAPEZOID = room('F04', wallsFromVertices('F04', F04_TRAPEZOID_VERTICES));

/** F05 — T03 : « nœud papillon » auto-intersectant (fermé mais non simple). */
export const F05_BOWTIE = room('F05', wallsFromVertices('F05', [vec(0, 0), vec(4000, 3000), vec(4000, 0), vec(0, 3000)]));

/** F06 — T05/T07/A05 : ouverture hors mur, sens inconnu, allège inconnue, chevauchement. */
export const F06_OPENINGS = room('F06', walls('F06', [4000, 3000, 4000, 3000], [90, 90, 90, 90]), {
  openings: [
    opening('F06', { id: 'out1', type: 'window', wallId: 'w2', offsetMm: k('F06', 2500), widthMm: k('F06', 800) }),
    opening('F06', { id: 'swingU', type: 'door', wallId: 'w1', offsetMm: k('F06', 100), widthMm: k('F06', 800), swing: u('F06') }),
    opening('F06', { id: 'sillU', type: 'window', wallId: 'w1', offsetMm: k('F06', 2000), widthMm: k('F06', 1000), sillHeightMm: u('F06') }),
    opening('F06', { id: 'ovl1', type: 'window', wallId: 'w3', offsetMm: k('F06', 500), widthMm: k('F06', 1000) }),
    opening('F06', { id: 'ovl2', type: 'window', wallId: 'w3', offsetMm: k('F06', 1200), widthMm: k('F06', 600) }),
  ],
});

/** F07 — T06 : cotes manifestement saisies en centimètres (400 × 300). */
export const F07_CM = room('F07', walls('F07', [400, 300, 400, 300], [90, 90, 90, 90]));

/** F08 — A07/M02-04 : radiateur sous fenêtre, évier existant sans réseaux, marche. */
const radiator: Obstacle = {
  id: 'rad1', kind: 'radiator', label: 'Radiateur', placement: { mode: 'wall', wallId: 'w1', offsetMm: k('F08', 1600) },
  widthMm: k('F08', 1000), depthMm: k('F08', 100), heightMm: k('F08', 600), elevationMm: k('F08', 150),
  mobility: 'fixed', state: 'existing',
};
const sink: Obstacle = {
  id: 'sink0', kind: 'existing_sink', label: 'Évier existant', placement: { mode: 'wall', wallId: 'w2', offsetMm: k('F08', 800) },
  widthMm: k('F08', 1200), depthMm: k('F08', 600), heightMm: k('F08', 900), elevationMm: k('F08', 0),
  mobility: 'unknown', state: 'existing',
};
export const F08_TECH = room('F08', walls('F08', [4000, 3000, 4000, 3000], [90, 90, 90, 90]), {
  openings: [
    opening('F08', {
      id: 'win1', type: 'window', wallId: 'w1', offsetMm: k('F08', 1500), widthMm: k('F08', 1200),
      heightMm: k('F08', 1150), sillHeightMm: k('F08', 1050),
    }),
  ],
  obstacles: [radiator, sink],
  levelChanges: [{ id: 'step1', description: 'Marche vers le séjour', heightDifferenceMm: k('F08', 170) }],
});

/** F09 — T27 : pièce incomplète (mur 2 inconnu), plafond inconnu, budget inconnu. */
export const F09_INCOMPLETE = room('F09', walls('F09', [4000, 3000, 4000, 3000], [90, 90, 90, 90]).map((w) =>
  w.id === 'w2' ? { ...w, lengthMm: u('F09') } : w,
), { ceilingHeightMm: u('F09') });

export const ROOM_FIXTURES = {
  F01_RECT, F02_L, F03_L_GAP, F04_TRAPEZOID, F05_BOWTIE, F06_OPENINGS, F07_CM, F08_TECH, F09_INCOMPLETE,
} as const;

export type FixtureId = keyof typeof ROOM_FIXTURES;
