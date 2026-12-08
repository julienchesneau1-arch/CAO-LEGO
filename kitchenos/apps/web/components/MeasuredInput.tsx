'use client';
/**
 * Saisie d'une mesure. Champ vide = INCONNU (jamais 0). Valeur entière exigée pour les mm.
 * La valeur n'est transmise qu'une fois valide ; une saisie invalide est signalée sur place.
 */
import { useEffect, useId, useState } from 'react';
import type { Measured } from '@kitchenos/domain';

interface Props {
  readonly label: string;
  readonly value: Measured<number>;
  readonly unit: 'mm' | '°' | 'EUR';
  readonly integer: boolean;
  readonly min: number;
  readonly max: number;
  readonly onCommit: (v: number | null) => void;
  readonly hint?: string;
  readonly testId?: string;
  readonly compact?: boolean;
}

export function parseMeasure(raw: string, integer: boolean, min: number, max: number): { ok: true; value: number | null } | { ok: false; error: string } {
  const s = raw.trim().replace(/\s/g, '').replace(',', '.');
  if (s === '') return { ok: true, value: null };
  if (!/^-?\d+(\.\d+)?$/.test(s)) return { ok: false, error: 'Nombre attendu' };
  const v = Number(s);
  if (integer && !Number.isInteger(v)) return { ok: false, error: 'Entier attendu (mm)' };
  if (v < min || v > max) return { ok: false, error: `Entre ${min} et ${max}` };
  return { ok: true, value: v };
}

export function MeasuredInput({ label, value, unit, integer, min, max, onCommit, hint, testId, compact }: Props) {
  const id = useId();
  const external = value.kind === 'known' ? String(value.value) : '';
  const [raw, setRaw] = useState(external);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setRaw(external);
    setError(null);
  }, [external]);

  const handle = (next: string) => {
    setRaw(next);
    const p = parseMeasure(next, integer, min, max);
    if (!p.ok) {
      setError(p.error);
      return;
    }
    setError(null);
    const current = value.kind === 'known' ? value.value : null;
    if (p.value !== current) {
      if (typeof window !== 'undefined') window.__kosInputAt = performance.now();
      onCommit(p.value);
    }
  };

  return (
    <div className={compact ? '' : 'space-y-0.5'}>
      <label htmlFor={id} className={compact ? 'sr-only' : 'block text-xs font-medium text-stone-700'}>
        {label}
      </label>
      <div className="flex items-center gap-1">
        <input
          id={id}
          data-testid={testId}
          className="field"
          inputMode="decimal"
          autoComplete="off"
          value={raw}
          placeholder="inconnu"
          aria-invalid={error !== null}
          aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
          onChange={(e) => handle(e.target.value)}
        />
        <span className="text-xs text-stone-500" aria-hidden="true">{unit}</span>
      </div>
      {error && <p id={`${id}-err`} role="alert" className="text-xs text-red-700">{error}</p>}
      {!error && hint && <p id={`${id}-hint`} className="text-[11px] text-amber-800">{hint}</p>}
    </div>
  );
}
