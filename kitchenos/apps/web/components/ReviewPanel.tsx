'use client';
/** S07 Revue : contrôles locaux, inconnues, actions. Aucun verdict global, aucun blocage d'exploration. */
import { useMemo } from 'react';
import type { Room } from '@kitchenos/domain';
import { evaluateRoom, summarize } from '@kitchenos/rules';
import type { RuleResult } from '@kitchenos/rules';

const STYLE: Record<RuleResult['status'], string> = {
  FAIL: 'bg-red-100 text-red-800',
  UNKNOWN: 'bg-amber-100 text-amber-900',
  PASS: 'bg-emerald-100 text-emerald-800',
  NOT_APPLICABLE: 'bg-stone-100 text-stone-700',
};
const LABEL: Record<RuleResult['status'], string> = { FAIL: 'FAIL', UNKNOWN: 'INCONNU', PASS: 'PASS', NOT_APPLICABLE: 'N/A' };
const ORDER: RuleResult['status'][] = ['FAIL', 'UNKNOWN', 'PASS', 'NOT_APPLICABLE'];

export function ReviewPanel({ room }: { room: Room }) {
  const evaluation = useMemo(() => evaluateRoom(room), [room]);
  const summary = summarize(evaluation.results);
  const sorted = [...evaluation.results].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  return (
    <section className="panel" aria-labelledby="review-h" data-testid="review">
      <h2 id="review-h" className="text-sm font-semibold">Revue des contrôles locaux</h2>
      <p className="mt-1 text-xs text-stone-600" data-testid="review-counts">
        {summary.counts.FAIL} FAIL · {summary.counts.UNKNOWN} inconnu(s) · {summary.counts.PASS} PASS · {summary.counts.NOT_APPLICABLE} N/A — aucun verdict global :
        ces contrôles ne valident ni la faisabilité ni le métré. Vous pouvez continuer à explorer.
      </p>
      {summary.technicalExportBlockers.length > 0 && (
        <p className="mt-1 text-xs font-medium text-red-800">Export technique bloqué tant que {summary.technicalExportBlockers.length} point(s) ne sont pas levés. Le dossier PDF reste disponible.</p>
      )}
      <ul className="mt-3 max-h-[40vh] space-y-1.5 overflow-auto pr-1">
        {sorted.map((r, i) => (
          <li key={`${r.ruleId}-${r.subject.id}-${i}`} className="text-xs" data-testid={`rule-${r.ruleId}-${r.subject.id}`} data-status={r.status}>
            <span className={`badge mr-1 ${STYLE[r.status]}`}>{LABEL[r.status]}</span>
            <span className="font-mono text-[10px] text-stone-500">{r.ruleId}</span> {r.message}
            {r.alternatives.length > 0 && r.status !== 'PASS' && <span className="block pl-14 text-stone-500">→ {r.alternatives.join(' · ')}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
