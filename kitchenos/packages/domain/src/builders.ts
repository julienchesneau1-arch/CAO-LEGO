import type {
  BudgetDeclaration,
  EnteredBy,
  IsoDateTime,
  Known,
  Provenance,
  Room,
  SourceType,
  Unknown,
  UnknownReason,
  VerificationStatus,
  Wall,
} from './model';

export function provenance(args: {
  sourceType: SourceType;
  enteredBy: EnteredBy;
  enteredAt: IsoDateTime;
  sourceRef?: string | null;
  verificationStatus?: VerificationStatus;
}): Provenance {
  return {
    sourceType: args.sourceType,
    sourceRef: args.sourceRef ?? null,
    enteredBy: args.enteredBy,
    enteredAt: args.enteredAt,
    verificationStatus: args.verificationStatus ?? 'declared',
  };
}

export const known = <T>(value: T, p: Provenance): Known<T> => ({ kind: 'known', value, provenance: p });

export const unknown = (reason: UnknownReason, p: Provenance): Unknown => ({
  kind: 'unknown',
  unknownReason: reason,
  provenance: p,
});

export type PresetKind = 'rectangle' | 'l_shape';

/**
 * Gabarits de pièce. Les longueurs sont INCONNUES (à saisir) ; les angles sont posés à 90°/270°
 * avec la provenance `preset_assumption` : ils restent signalés « à vérifier » dans le dossier.
 * Aucune longueur n'est déduite d'une autre (pas d'égalité implicite des murs opposés).
 */
export function presetWalls(kind: PresetKind, at: IsoDateTime): Wall[] {
  const userP = provenance({ sourceType: 'user_input', enteredBy: 'client', enteredAt: at });
  const presetP = provenance({
    sourceType: 'preset_assumption',
    sourceRef: `preset:${kind}`,
    enteredBy: 'system',
    enteredAt: at,
  });
  const angles = kind === 'rectangle' ? [90, 90, 90, 90] : [90, 90, 270, 90, 90, 90];
  return angles.map((a, i) => ({
    id: `w${i + 1}`,
    label: `Mur ${i + 1}`,
    lengthMm: unknown('not_measured', userP),
    interiorAngleDeg: known(a, presetP),
  }));
}

export function emptyRoom(id: string, name: string, at: IsoDateTime, kind: PresetKind = 'rectangle'): Room {
  const p = provenance({ sourceType: 'user_input', enteredBy: 'client', enteredAt: at });
  return {
    id,
    name,
    walls: presetWalls(kind, at),
    ceilingHeightMm: unknown('not_measured', p),
    openings: [],
    obstacles: [],
    utilities: [],
    levelChanges: [],
  };
}

export function unknownBudget(at: IsoDateTime): BudgetDeclaration {
  return {
    envelope: unknown('not_yet_asked', provenance({ sourceType: 'user_input', enteredBy: 'client', enteredAt: at })),
    scopeIncluded: [],
  };
}
