'use client';
import { useEffect, useState } from 'react';
import { loadWorkspace } from '../lib/workspace';

/** Indique l'état du projet local, sans jamais le modifier. */
export function ResumeLink() {
  const [info, setInfo] = useState<string | null>(null);
  useEffect(() => {
    const r = loadWorkspace(window.localStorage);
    setInfo(r.status === 'ok' ? `Projet local « ${r.workspace.draft.name} » — ${r.workspace.revisions.length} révision(s)` : r.status === 'corrupt' ? 'Projet local illisible : ouvrez le relevé pour le récupérer.' : null);
  }, []);
  return info ? <p className="self-center text-sm text-stone-600" data-testid="resume-info">{info}</p> : null;
}
