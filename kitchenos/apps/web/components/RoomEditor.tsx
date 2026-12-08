'use client';
/** S04 Room + S07 Revue + S08 Passport (local). Chargement, autosauvegarde, révisions, exports. */
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import Link from 'next/link';
import type { ProjectContent } from '@kitchenos/domain';
import { canonicalJson, parseProjectContent } from '@kitchenos/domain';
import { buildJsonExport, buildSnapshot, renderPassportPdf, verifyJsonExport, EXPORT_FORMAT } from '@kitchenos/passport';
import type { PassportExport } from '@kitchenos/passport';
import { content as fixtureContent, ROOM_FIXTURES } from '@kitchenos/fixtures';
import { initialState, reducer } from '../lib/editor-state';
import { commitRevision, headRevision, loadWorkspace, newWorkspace, saveDraft } from '../lib/workspace';
import type { Workspace } from '../lib/workspace';
import { checkImageFile, checkJsonFile, downloadBytes } from '../lib/download';
import { PlanSvg } from './PlanSvg';
import { ReviewPanel } from './ReviewPanel';
import { BudgetEditor, ObstaclesEditor, OpeningsEditor, WallsEditor } from './Editors';

type Phase = { kind: 'loading' } | { kind: 'corrupt'; message: string } | { kind: 'ready' };
const now = () => new Date().toISOString();
const randomId = () => `proj-${Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('')}`;

export function RoomEditor() {
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [ws, setWs] = useState<Workspace | null>(null);
  const [state, dispatch] = useReducer(reducer, null, () => initialState(newWorkspace('pending', '1970-01-01T00:00:00.000Z').draft));
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [refImage, setRefImage] = useState<string | null>(null);
  const [fictive, setFictive] = useState(false);
  const loaded = useRef(false);

  // Chargement initial (navigateur uniquement).
  useEffect(() => {
    const r = loadWorkspace(window.localStorage);
    if (r.status === 'corrupt') {
      setPhase({ kind: 'corrupt', message: r.issues.slice(0, 3).map((i) => `${i.path} : ${i.message}`).join(' ; ') });
      return;
    }
    const w = r.status === 'ok' ? r.workspace : newWorkspace(randomId(), now());
    if (r.status === 'empty') window.localStorage.setItem('kitchenos.l1.workspace', JSON.stringify(w));
    setWs(w);
    dispatch({ type: 'load', content: w.draft });
    loaded.current = true;
    setPhase({ kind: 'ready' });
    setStatus(r.status === 'ok' ? `Projet repris (${w.revisions.length} révision(s)).` : 'Nouveau projet local créé.');
  }, []);

  // Autosauvegarde du brouillon (debounce 300 ms).
  useEffect(() => {
    if (!loaded.current || !ws) return;
    const t = setTimeout(() => {
      setWs((cur) => (cur ? saveDraft(window.localStorage, cur, state.content) : cur));
    }, 300);
    return () => clearTimeout(t);
    // ws volontairement hors dépendances : seule une modification du contenu déclenche l'écriture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.content]);

  // Raccourcis annuler/refaire hors champs de saisie.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        dispatch({ type: e.shiftKey ? 'redo' : 'undo' });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        dispatch({ type: 'redo' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const head = ws ? headRevision(ws) : null;
  const dirty = useMemo(() => !head || canonicalJson(head.content) !== canonicalJson(state.content), [head, state.content]);

  const commit = useCallback(async (): Promise<Workspace | null> => {
    if (!ws) return null;
    const r = await commitRevision(window.localStorage, ws, ws.revisions.length, state.content, now());
    if (r.status === 409) {
      setStatus(`Conflit : la révision ${r.currentRevision} a été enregistrée ailleurs (autre onglet). Rechargez la page pour la récupérer ; rien n’a été écrasé.`);
      return null;
    }
    if (r.status === 422) {
      setStatus(`Enregistrement refusé : ${r.issues.slice(0, 2).map((i) => i.message).join(' ; ')}`);
      return null;
    }
    setWs(r.workspace);
    setStatus(`Révision ${r.revision.revision} enregistrée (${r.revision.checksum.slice(0, 19)}…).`);
    return r.workspace;
  }, [ws, state.content]);

  const exportPassport = useCallback(async (kind: 'pdf' | 'json') => {
    setBusy(true);
    try {
      let w = ws;
      if (dirty) w = await commit();
      const h = w ? headRevision(w) : null;
      if (!w || !h) return;
      const snapshot = await buildSnapshot({ projectId: w.projectId, revision: h.revision, content: h.content, generatedAt: now() });
      if (kind === 'pdf') {
        downloadBytes(await renderPassportPdf(snapshot, h.content), `kitchenos-passport-r${h.revision}.pdf`, 'application/pdf');
      } else {
        downloadBytes(JSON.stringify(await buildJsonExport(snapshot, h.content), null, 2), `kitchenos-passport-r${h.revision}.json`, 'application/json');
      }
      setStatus(`Passport ${kind.toUpperCase()} généré pour la révision ${h.revision}.`);
    } catch (e) {
      setStatus(`Échec de génération : ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  }, [ws, dirty, commit]);

  const importJson = async (f: File) => {
    const err = checkJsonFile(f);
    if (err) return setStatus(`Import refusé : ${err}`);
    let data: unknown;
    try {
      data = JSON.parse(await f.text());
    } catch {
      return setStatus('Import refusé : JSON illisible.');
    }
    let candidate: unknown = data;
    if ((data as { format?: unknown })?.format === EXPORT_FORMAT) {
      const v = await verifyJsonExport(data as PassportExport);
      if (!v.ok) return setStatus(`Import refusé : export altéré (${v.reason}).`);
      candidate = (data as PassportExport).content;
    }
    const p = parseProjectContent(candidate);
    if (!p.ok) return setStatus(`Import refusé : ${p.issues.length} problème(s), ex. ${p.issues[0]!.path} — ${p.issues[0]!.message}`);
    dispatch({ type: 'load', content: p.value });
    setFictive(false);
    setStatus('Dossier importé comme brouillon (non enregistré en révision).');
  };

  const loadFixture = (key: string) => {
    const room = ROOM_FIXTURES[key as keyof typeof ROOM_FIXTURES];
    if (!room) return;
    dispatch({ type: 'load', content: fixtureContent(key.split('_')[0]!, room) as ProjectContent });
    setFictive(true);
    setStatus(`Exemple fictif ${key} chargé (données synthétiques).`);
  };

  if (phase.kind === 'loading') return <main id="main" className="p-6 text-sm" aria-busy="true">Chargement du projet local…</main>;
  if (phase.kind === 'corrupt') {
    return (
      <main id="main" className="mx-auto max-w-xl space-y-3 p-6">
        <h1 className="text-lg font-semibold">Projet local illisible</h1>
        <p className="text-sm" role="alert">Les données enregistrées dans ce navigateur ne respectent pas le format attendu : {phase.message}</p>
        <p className="text-sm">Rien n’a été modifié. Vous pouvez exporter les données brutes avant de réinitialiser.</p>
        <div className="flex gap-2">
          <button type="button" className="btn" onClick={() => downloadBytes(window.localStorage.getItem('kitchenos.l1.workspace') ?? '', 'kitchenos-donnees-brutes.json', 'application/json')}>Exporter les données brutes</button>
          <button type="button" className="btn" onClick={() => { if (window.confirm('Effacer le projet local illisible ?')) { window.localStorage.removeItem('kitchenos.l1.workspace'); window.location.reload(); } }}>Réinitialiser</button>
        </div>
      </main>
    );
  }

  const c = state.content;
  return (
    <main id="main" className="mx-auto max-w-[1500px] space-y-4 p-3 sm:p-5">
      <header className="flex flex-wrap items-center gap-2">
        <Link href="/" className="text-sm text-oak-700 underline">Accueil</Link>
        <h1 className="mr-auto text-lg font-semibold">
          <label htmlFor="project-name" className="sr-only">Nom du projet</label>
          <input id="project-name" className="rounded border border-transparent bg-transparent px-1 hover:border-stone-300" value={c.name}
            onChange={(e) => dispatch({ type: 'rename', name: e.target.value.slice(0, 200), at: now() })} />
        </h1>
        <span className="text-xs text-stone-600" data-testid="revision-badge">
          {head ? `Révision ${head.revision}` : 'Aucune révision'}{dirty ? ' · modifications non enregistrées' : ' · à jour'}
        </span>
        <button type="button" className="btn" onClick={() => dispatch({ type: 'undo' })} disabled={state.past.length === 0}>Annuler</button>
        <button type="button" className="btn" onClick={() => dispatch({ type: 'redo' })} disabled={state.future.length === 0}>Rétablir</button>
        <button type="button" className="btn" onClick={() => void commit()} disabled={!dirty || busy}>Enregistrer la révision</button>
        <button type="button" className="btn btn-primary" onClick={() => void exportPassport('pdf')} disabled={busy}>
          {dirty ? 'Enregistrer et générer le Passport PDF' : 'Passport PDF'}
        </button>
        <button type="button" className="btn" onClick={() => void exportPassport('json')} disabled={busy}>Export JSON</button>
      </header>
      <p role="status" aria-live="polite" className="min-h-[1.25rem] text-sm text-stone-700" data-testid="status">{status}</p>
      {fictive && <p className="rounded bg-sky-50 px-3 py-1 text-xs text-sky-900">Exemple FICTIF chargé : données synthétiques, aucune donnée client.</p>}

      <div className="grid gap-4 lg:grid-cols-[minmax(340px,440px)_1fr]">
        <div className="space-y-4">
          <WallsEditor content={c} dispatch={dispatch} />
          <OpeningsEditor content={c} dispatch={dispatch} />
          <ObstaclesEditor content={c} dispatch={dispatch} />
          <BudgetEditor content={c} dispatch={dispatch} />
          <section className="panel space-y-2 text-sm" aria-labelledby="io-h">
            <h2 id="io-h" className="text-sm font-semibold">Fichiers</h2>
            <p className="rounded bg-stone-100 px-2 py-1 text-xs text-stone-700" data-testid="integration-status">
              Export vers un logiciel de conception professionnel : <strong>non disponible</strong> (intégration non qualifiée).
              Le Passport PDF et l’export JSON générique restent utilisables.
            </p>
            <label className="block text-xs">Importer un dossier JSON (KitchenOS)
              <input type="file" accept=".json,application/json" className="mt-1 block text-xs" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importJson(f); e.target.value = ''; }} />
            </label>
            <label className="block text-xs">Photo ou croquis de référence (affiché seulement, jamais envoyé ni analysé)
              <input type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 block text-xs" onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const err = checkImageFile(f);
                if (err) return setStatus(`Image refusée : ${err}`);
                setRefImage((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(f); });
              }} />
            </label>
            <label className="block text-xs">Charger un exemple fictif
              <select className="field mt-1" defaultValue="" onChange={(e) => { loadFixture(e.target.value); e.target.value = ''; }}>
                <option value="" disabled>Choisir…</option>
                {Object.keys(ROOM_FIXTURES).map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </label>
          </section>
        </div>
        <div className="space-y-4">
          <PlanSvg room={c.room} />
          {refImage && (
            <figure className="panel">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={refImage} alt="Référence fournie par l’utilisateur (non analysée)" className="max-h-72 w-auto" />
              <figcaption className="mt-1 text-xs text-stone-600">Référence visuelle locale : aucune lecture automatique (OCR), non enregistrée.</figcaption>
            </figure>
          )}
          <ReviewPanel room={c.room} />
          {ws && ws.revisions.length > 0 && (
            <section className="panel" aria-labelledby="rev-h">
              <h2 id="rev-h" className="text-sm font-semibold">Révisions (immuables)</h2>
              <ol className="mt-2 space-y-1 text-xs">
                {[...ws.revisions].reverse().map((r) => (
                  <li key={r.revision}><strong>r{r.revision}</strong> · {r.createdAt} · <span className="font-mono">{r.checksum.slice(0, 23)}…</span></li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
