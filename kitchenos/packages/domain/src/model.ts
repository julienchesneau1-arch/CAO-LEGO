/**
 * Modèle canonique KitchenOS — sous-ensemble L1 (Room + Passport).
 *
 * Règles de contrat (PRD V3 §5) :
 * - Dimensions : entiers, millimètres. Angles : degrés, explicites.
 * - Toute valeur métier mesurée/déclarée porte sa provenance.
 * - Inconnu ≠ 0 : une valeur inconnue est un état distinct (`kind: 'unknown'`) avec motif.
 * - Le relevé (longueurs + angles saisis) est la source de vérité ; le polygone est dérivé.
 */

export const SCHEMA_VERSION = 1 as const;

export type IsoDateTime = string;

export type SourceType =
  | 'user_input'
  /** Valeur posée par un gabarit (ex. angle droit du preset rectangle) : à vérifier. */
  | 'preset_assumption'
  | 'fixture_synthetic'
  | 'file_reference';

export type EnteredBy = 'client' | 'concepteur' | 'system' | 'fixture';

export type VerificationStatus = 'declared' | 'verified_by_professional' | 'contested';

export interface Provenance {
  readonly sourceType: SourceType;
  readonly sourceRef: string | null;
  readonly enteredBy: EnteredBy;
  readonly enteredAt: IsoDateTime;
  readonly verificationStatus: VerificationStatus;
}

export type UnknownReason =
  | 'not_measured'
  | 'client_does_not_know'
  | 'not_yet_asked'
  | 'contested';

export interface Known<T> {
  readonly kind: 'known';
  readonly value: T;
  readonly provenance: Provenance;
}

export interface Unknown {
  readonly kind: 'unknown';
  readonly unknownReason: UnknownReason;
  readonly provenance: Provenance;
}

export type Measured<T> = Known<T> | Unknown;

export const valueOrNull = <T>(m: Measured<T>): T | null => (m.kind === 'known' ? m.value : null);

/* ----------------------------- Room ----------------------------- */

export interface Wall {
  readonly id: string;
  readonly label: string;
  readonly lengthMm: Measured<number>;
  /** Angle intérieur au sommet de FIN du mur (entre ce mur et le suivant). */
  readonly interiorAngleDeg: Measured<number>;
}

export type OpeningType = 'door' | 'window' | 'french_window' | 'passage';

export interface SwingSpec {
  /** Côté d'ouverture du vantail ; `sliding` = coulissant ; `none` = baie libre. */
  readonly side: 'into_room' | 'out_of_room' | 'sliding' | 'none';
  /** Charnière côté début ou fin du mur (sens de parcours). `na` si sans charnière. */
  readonly hinge: 'wall_start' | 'wall_end' | 'na';
}

export interface Opening {
  readonly id: string;
  readonly type: OpeningType;
  readonly wallId: string;
  /** Distance le long du mur, depuis son sommet de départ, jusqu'au premier tableau. */
  readonly offsetMm: Measured<number>;
  readonly widthMm: Measured<number>;
  readonly heightMm: Measured<number>;
  /** Allège (hauteur du bas de l'ouverture au-dessus du sol fini). */
  readonly sillHeightMm: Measured<number>;
  readonly swing: Measured<SwingSpec>;
}

export type ObstacleKind =
  | 'radiator'
  | 'column'
  | 'boiler'
  | 'duct'
  | 'meter'
  | 'existing_sink'
  | 'other';

export type Mobility = 'fixed' | 'movable' | 'unknown';

export interface WallPlacement {
  readonly mode: 'wall';
  readonly wallId: string;
  readonly offsetMm: Measured<number>;
}

export interface Obstacle {
  readonly id: string;
  readonly kind: ObstacleKind;
  readonly label: string;
  readonly placement: WallPlacement;
  readonly widthMm: Measured<number>;
  readonly depthMm: Measured<number>;
  readonly heightMm: Measured<number>;
  readonly elevationMm: Measured<number>;
  readonly mobility: Mobility;
  readonly state: 'existing' | 'projected';
}

export type UtilityKind = 'water_supply' | 'drain' | 'electric' | 'gas' | 'ventilation';

export interface Utility {
  readonly id: string;
  readonly kind: UtilityKind;
  /** Position déclarée sur un mur ; inconnue par défaut. Un évier existant n'est PAS une preuve. */
  readonly location: Measured<{ readonly wallId: string; readonly offsetMm: number }>;
}

export interface LevelChange {
  readonly id: string;
  readonly description: string;
  readonly heightDifferenceMm: Measured<number>;
}

export interface Room {
  readonly id: string;
  readonly name: string;
  /** Ordre CCW vu de dessus, intérieur à gauche. */
  readonly walls: readonly Wall[];
  readonly ceilingHeightMm: Measured<number>;
  readonly openings: readonly Opening[];
  readonly obstacles: readonly Obstacle[];
  readonly utilities: readonly Utility[];
  readonly levelChanges: readonly LevelChange[];
}

/* ----------------------------- Budget ----------------------------- */

export type TaxBasis = 'TTC' | 'HT';

export type BudgetScopeItem =
  | 'furniture'
  | 'appliances'
  | 'sink_tap'
  | 'worktop'
  | 'installation'
  | 'delivery'
  | 'other_works';

export type BudgetValue =
  | { readonly mode: 'amount'; readonly amountCents: number; readonly taxBasis: TaxBasis }
  | { readonly mode: 'range'; readonly minCents: number; readonly maxCents: number; readonly taxBasis: TaxBasis };

export interface BudgetDeclaration {
  /** Enveloppe DÉCLARÉE par le client. Jamais un prix, jamais un devis (décision D01). */
  readonly envelope: Measured<BudgetValue>;
  /** Postes déclarés inclus ; les autres sont inconnus, pas exclus. */
  readonly scopeIncluded: readonly BudgetScopeItem[];
}

/* ----------------------------- Projet ----------------------------- */

export type ProjectOrigin = 'kitchenos_acquisition' | 'partner_link' | 'unknown';

export interface ProjectContent {
  readonly schemaVersion: typeof SCHEMA_VERSION;
  readonly name: string;
  readonly room: Room;
  readonly budget: BudgetDeclaration;
}

export interface Project {
  readonly id: string;
  readonly tenantId: string;
  readonly origin: ProjectOrigin;
  readonly createdAt: IsoDateTime;
  readonly updatedAt: IsoDateTime;
  /** Révision courante (≥ 1). Les révisions sont immuables. */
  readonly revision: number;
  readonly content: ProjectContent;
}

export interface Revision {
  readonly projectId: string;
  readonly revision: number;
  readonly createdAt: IsoDateTime;
  readonly content: ProjectContent;
  readonly contentChecksum: string;
}
