'use client';
/** Panneaux de saisie : murs, ouvertures, éléments fixes, niveaux, budget déclaré. */
import { useState } from 'react';
import type { Dispatch } from 'react';
import type { ObstacleKind, OpeningType, ProjectContent, SwingSpec } from '@kitchenos/domain';
import { MeasuredInput } from './MeasuredInput';
import type { EditorAction } from '../lib/editor-state';
import { OBSTACLE_LABELS } from '../lib/editor-state';

type D = Dispatch<EditorAction>;
const now = () => new Date().toISOString();

export function WallsEditor({ content, dispatch }: { content: ProjectContent; dispatch: D }) {
  const walls = content.room.walls;
  return (
    <section className="panel space-y-3" aria-labelledby="walls-h">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="walls-h" className="text-sm font-semibold">Murs (sens inverse des aiguilles d’une montre)</h2>
        <div className="flex gap-1">
          <button type="button" className="btn" onClick={() => confirmPreset(dispatch, 'rectangle')}>Gabarit rectangle</button>
          <button type="button" className="btn" onClick={() => confirmPreset(dispatch, 'l_shape')}>Gabarit en L</button>
        </div>
      </div>
      <p className="text-xs text-stone-600">
        Longueur intérieure de chaque mur en millimètres. Angle intérieur au bout du mur (90° = coin rentrant habituel, 270° = coin saillant). Champ vide = inconnu.
      </p>
      <ol className="space-y-2">
        {walls.map((w, i) => {
          const preset = w.interiorAngleDeg.kind === 'known' && w.interiorAngleDeg.provenance.sourceType === 'preset_assumption';
          return (
            <li key={w.id} className="grid grid-cols-[4.5rem_1fr_1fr_auto] items-start gap-2" data-testid={`wall-row-${i + 1}`}>
              <span className="pt-1 text-sm font-medium">{w.label}</span>
              <MeasuredInput label={`${w.label} — longueur`} testId={`wall-length-${i + 1}`} value={w.lengthMm} unit="mm" integer min={1} max={100000}
                onCommit={(v) => dispatch({ type: 'wallLength', index: i, value: v, at: now() })} />
              <MeasuredInput label={`${w.label} — angle intérieur en fin de mur`} testId={`wall-angle-${i + 1}`} value={w.interiorAngleDeg} unit="°" integer={false} min={1} max={359}
                {...(preset ? { hint: 'Gabarit — à vérifier' } : {})}
                onCommit={(v) => dispatch({ type: 'wallAngle', index: i, value: v, at: now() })} />
              <div className="flex gap-1 pt-0.5">
                <button type="button" className="btn px-2" aria-label={`Insérer un mur après ${w.label}`} onClick={() => dispatch({ type: 'addWall', afterIndex: i, at: now() })}>+</button>
                <button type="button" className="btn px-2" aria-label={`Supprimer ${w.label}`} disabled={walls.length <= 3} onClick={() => dispatch({ type: 'removeWall', index: i })}>×</button>
              </div>
            </li>
          );
        })}
      </ol>
      <MeasuredInput label="Hauteur sous plafond" testId="ceiling" value={content.room.ceilingHeightMm} unit="mm" integer min={1} max={10000}
        onCommit={(v) => dispatch({ type: 'ceiling', value: v, at: now() })} />
    </section>
  );
}

function confirmPreset(dispatch: D, kind: 'rectangle' | 'l_shape') {
  if (typeof window !== 'undefined' && !window.confirm('Remplacer les murs par le gabarit ? Les ouvertures des murs supprimés seront retirées. (Annulable)')) return;
  dispatch({ type: 'preset', kind, at: now() });
}

const SWINGS: { key: string; label: string; value: SwingSpec | null }[] = [
  { key: 'unknown', label: 'Sens inconnu', value: null },
  { key: 'in-start', label: 'Vers l’intérieur, charnière début', value: { side: 'into_room', hinge: 'wall_start' } },
  { key: 'in-end', label: 'Vers l’intérieur, charnière fin', value: { side: 'into_room', hinge: 'wall_end' } },
  { key: 'out-start', label: 'Vers l’extérieur, charnière début', value: { side: 'out_of_room', hinge: 'wall_start' } },
  { key: 'out-end', label: 'Vers l’extérieur, charnière fin', value: { side: 'out_of_room', hinge: 'wall_end' } },
  { key: 'sliding', label: 'Coulissant', value: { side: 'sliding', hinge: 'na' } },
  { key: 'none', label: 'Sans vantail', value: { side: 'none', hinge: 'na' } },
];
const swingKey = (s: SwingSpec | null) => SWINGS.find((x) => (x.value === null ? s === null : s !== null && x.value.side === s.side && x.value.hinge === s.hinge))?.key ?? 'unknown';

const OPENING_TYPES: Record<OpeningType, string> = { door: 'Porte', window: 'Fenêtre', french_window: 'Porte-fenêtre', passage: 'Passage' };

export function OpeningsEditor({ content, dispatch }: { content: ProjectContent; dispatch: D }) {
  const { walls, openings } = content.room;
  const [type, setType] = useState<OpeningType>('door');
  const [wallId, setWallId] = useState<string>(walls[0]?.id ?? '');
  const validWall = walls.some((w) => w.id === wallId) ? wallId : (walls[0]?.id ?? '');
  return (
    <section className="panel space-y-3" aria-labelledby="open-h">
      <h2 id="open-h" className="text-sm font-semibold">Portes et fenêtres</h2>
      <p className="text-xs text-stone-600">Position = distance depuis le début du mur jusqu’au premier tableau. Allège = hauteur du bas de l’ouverture.</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs">Type
          <select className="field" value={type} onChange={(e) => setType(e.target.value as OpeningType)}>
            {Object.entries(OPENING_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="text-xs">Mur
          <select className="field" value={validWall} onChange={(e) => setWallId(e.target.value)}>
            {walls.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
          </select>
        </label>
        <button type="button" className="btn" onClick={() => dispatch({ type: 'addOpening', openingType: type, wallId: validWall, at: now() })}>Ajouter</button>
      </div>
      <ul className="space-y-3">
        {openings.map((o) => (
          <li key={o.id} className="rounded border border-stone-200 p-2" data-testid={`opening-row-${o.id}`}>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <strong className="text-sm">{o.id}</strong>
              <select aria-label={`Type de ${o.id}`} className="field w-auto" value={o.type} onChange={(e) => dispatch({ type: 'openingMeta', id: o.id, patch: { type: e.target.value as OpeningType } })}>
                {Object.entries(OPENING_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <select aria-label={`Mur de ${o.id}`} className="field w-auto" value={o.wallId} onChange={(e) => dispatch({ type: 'openingMeta', id: o.id, patch: { wallId: e.target.value } })}>
                {walls.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
              </select>
              <button type="button" className="btn ml-auto px-2" aria-label={`Supprimer ${o.id}`} onClick={() => dispatch({ type: 'removeOpening', id: o.id })}>×</button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <MeasuredInput label="Position" testId={`${o.id}-offset`} value={o.offsetMm} unit="mm" integer min={0} max={100000} onCommit={(v) => dispatch({ type: 'openingNumber', id: o.id, field: 'offsetMm', value: v, at: now() })} />
              <MeasuredInput label="Largeur" testId={`${o.id}-width`} value={o.widthMm} unit="mm" integer min={1} max={100000} onCommit={(v) => dispatch({ type: 'openingNumber', id: o.id, field: 'widthMm', value: v, at: now() })} />
              <MeasuredInput label="Hauteur" testId={`${o.id}-height`} value={o.heightMm} unit="mm" integer min={1} max={10000} onCommit={(v) => dispatch({ type: 'openingNumber', id: o.id, field: 'heightMm', value: v, at: now() })} />
              <MeasuredInput label="Allège" testId={`${o.id}-sill`} value={o.sillHeightMm} unit="mm" integer min={0} max={10000} onCommit={(v) => dispatch({ type: 'openingNumber', id: o.id, field: 'sillHeightMm', value: v, at: now() })} />
            </div>
            <label className="mt-2 block text-xs">Sens d’ouverture
              <select className="field" data-testid={`${o.id}-swing`} value={swingKey(o.swing.kind === 'known' ? o.swing.value : null)}
                onChange={(e) => dispatch({ type: 'openingSwing', id: o.id, value: SWINGS.find((s) => s.key === e.target.value)?.value ?? null, at: now() })}>
                {SWINGS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ObstaclesEditor({ content, dispatch }: { content: ProjectContent; dispatch: D }) {
  const { walls, obstacles, levelChanges } = content.room;
  const [kind, setKind] = useState<ObstacleKind>('radiator');
  const [wallId, setWallId] = useState<string>(walls[0]?.id ?? '');
  const [step, setStep] = useState('');
  const validWall = walls.some((w) => w.id === wallId) ? wallId : (walls[0]?.id ?? '');
  return (
    <section className="panel space-y-3" aria-labelledby="obs-h">
      <h2 id="obs-h" className="text-sm font-semibold">Éléments fixes et niveaux</h2>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs">Élément
          <select className="field" value={kind} onChange={(e) => setKind(e.target.value as ObstacleKind)}>
            {Object.entries(OBSTACLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="text-xs">Mur
          <select className="field" value={validWall} onChange={(e) => setWallId(e.target.value)}>
            {walls.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
          </select>
        </label>
        <button type="button" className="btn" onClick={() => dispatch({ type: 'addObstacle', kind, wallId: validWall, at: now() })}>Ajouter</button>
      </div>
      <ul className="space-y-3">
        {obstacles.map((o) => (
          <li key={o.id} className="rounded border border-stone-200 p-2">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <strong className="text-sm">{o.label}</strong>
              <select aria-label={`Mur de ${o.label}`} className="field w-auto" value={o.placement.wallId} onChange={(e) => dispatch({ type: 'obstacleMeta', id: o.id, patch: { wallId: e.target.value } })}>
                {walls.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
              </select>
              <select aria-label={`Mobilité de ${o.label}`} className="field w-auto" value={o.mobility} onChange={(e) => dispatch({ type: 'obstacleMeta', id: o.id, patch: { mobility: e.target.value as 'fixed' | 'movable' | 'unknown' } })}>
                <option value="unknown">Déplaçable ? inconnu</option>
                <option value="fixed">Fixe</option>
                <option value="movable">Déplaçable</option>
              </select>
              <button type="button" className="btn ml-auto px-2" aria-label={`Supprimer ${o.label}`} onClick={() => dispatch({ type: 'removeObstacle', id: o.id })}>×</button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <MeasuredInput label="Position" value={o.placement.offsetMm} unit="mm" integer min={0} max={100000} onCommit={(v) => dispatch({ type: 'obstacleNumber', id: o.id, field: 'offsetMm', value: v, at: now() })} />
              <MeasuredInput label="Largeur" value={o.widthMm} unit="mm" integer min={1} max={100000} onCommit={(v) => dispatch({ type: 'obstacleNumber', id: o.id, field: 'widthMm', value: v, at: now() })} />
              <MeasuredInput label="Profondeur" value={o.depthMm} unit="mm" integer min={1} max={100000} onCommit={(v) => dispatch({ type: 'obstacleNumber', id: o.id, field: 'depthMm', value: v, at: now() })} />
              <MeasuredInput label="Hauteur" value={o.heightMm} unit="mm" integer min={1} max={10000} onCommit={(v) => dispatch({ type: 'obstacleNumber', id: o.id, field: 'heightMm', value: v, at: now() })} />
              <MeasuredInput label="Hauteur du bas (depuis le sol)" value={o.elevationMm} unit="mm" integer min={0} max={10000} onCommit={(v) => dispatch({ type: 'obstacleNumber', id: o.id, field: 'elevationMm', value: v, at: now() })} />
            </div>
          </li>
        ))}
      </ul>
      <div className="border-t border-stone-200 pt-3">
        <h3 className="text-xs font-semibold">Changements de niveau (marche)</h3>
        <p className="text-[11px] text-stone-600">Non représentés en 2D : ils sont signalés et bloquent tout export technique, jamais le dessin.</p>
        <div className="mt-1 flex gap-2">
          <label className="sr-only" htmlFor="step-desc">Description du changement de niveau</label>
          <input id="step-desc" className="field" placeholder="ex. marche vers le séjour" value={step} onChange={(e) => setStep(e.target.value)} />
          <button type="button" className="btn" onClick={() => { dispatch({ type: 'addLevelChange', description: step.trim(), heightMm: null, at: now() }); setStep(''); }}>Signaler</button>
        </div>
        <ul className="mt-2 space-y-1">
          {levelChanges.map((l) => (
            <li key={l.id} className="flex items-center justify-between text-xs">
              <span>{l.description}</span>
              <button type="button" className="btn px-2" aria-label={`Retirer ${l.description}`} onClick={() => dispatch({ type: 'removeLevelChange', id: l.id })}>×</button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function BudgetEditor({ content, dispatch }: { content: ProjectContent; dispatch: D }) {
  const env = content.budget.envelope;
  const v = env.kind === 'known' ? env.value : null;
  const amount = v?.mode === 'amount' ? Math.round(v.amountCents / 100) : null;
  const basis = v?.taxBasis ?? 'TTC';
  const known = (n: number) => ({ kind: 'known' as const, value: n, provenance: env.provenance });
  return (
    <section className="panel space-y-2" aria-labelledby="budget-h">
      <h2 id="budget-h" className="text-sm font-semibold">Budget déclaré (facultatif)</h2>
      <p className="text-xs text-stone-600">Enveloppe que vous déclarez. KitchenOS ne calcule aucun prix : le professionnel établit le devis.</p>
      {v?.mode === 'range' && (
        <p className="text-xs" data-testid="budget-range">
          Fourchette déclarée : {Math.round(v.minCents / 100)} à {Math.round(v.maxCents / 100)} EUR {v.taxBasis}. Saisir un montant ci-dessous la remplace.
        </p>
      )}
      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
        <MeasuredInput label="Montant" testId="budget-amount" value={amount === null ? { kind: 'unknown', unknownReason: 'client_does_not_know', provenance: env.provenance } : known(amount)} unit="EUR" integer min={0} max={10_000_000}
          onCommit={(n) => dispatch({ type: 'budget', value: n === null ? null : { mode: 'amount', amountCents: n * 100, taxBasis: basis }, at: now() })} />
        <label className="text-xs">Base
          <select className="field" value={basis} disabled={amount === null}
            onChange={(e) => amount !== null && dispatch({ type: 'budget', value: { mode: 'amount', amountCents: amount * 100, taxBasis: e.target.value as 'TTC' | 'HT' }, at: now() })}>
            <option value="TTC">TTC</option>
            <option value="HT">HT</option>
          </select>
        </label>
      </div>
    </section>
  );
}
