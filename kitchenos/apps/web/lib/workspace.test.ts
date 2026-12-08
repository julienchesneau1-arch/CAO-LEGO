import { describe, expect, it } from 'vitest';
import { content, ROOM_FIXTURES } from '@kitchenos/fixtures';
import { commitRevision, loadWorkspace, newWorkspace, saveDraft, STORAGE_KEY } from './workspace';
import type { KeyValueStorage } from './workspace';

class MemStorage implements KeyValueStorage {
  readonly m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
}
const AT = '2026-12-08T10:00:00.000Z';

describe('espace de travail local', () => {
  it('[L1-UI-02] sauvegarde puis restauration à l’identique', async () => {
    const st = new MemStorage();
    const ws = newWorkspace('p1', AT, content('F01', ROOM_FIXTURES.F01_RECT));
    const r = await commitRevision(st, ws, 0, ws.draft, AT);
    expect(r.status).toBe(200);
    const back = loadWorkspace(st);
    expect(back.status).toBe('ok');
    if (back.status === 'ok') {
      expect(back.workspace.revisions).toHaveLength(1);
      expect(back.workspace.draft).toEqual(ws.draft);
    }
  });

  it('[L1-UI-05] deux onglets : le second enregistrement obsolète → 409, rien d’écrasé', async () => {
    const st = new MemStorage();
    const ws = newWorkspace('p1', AT, content('F01', ROOM_FIXTURES.F01_RECT));
    st.setItem(STORAGE_KEY, JSON.stringify(ws));
    const tabA = await commitRevision(st, ws, 0, ws.draft, AT);
    expect(tabA.status).toBe(200);
    const tabB = await commitRevision(st, ws, 0, { ...ws.draft, name: 'onglet B' }, AT);
    expect(tabB).toEqual({ status: 409, currentRevision: 1 });
    const back = loadWorkspace(st);
    expect(back.status === 'ok' && back.workspace.revisions[0]!.content.name).toBe(ws.draft.name);
    // Brouillon de B sauvegardé sans perdre la révision de A.
    saveDraft(st, ws, { ...ws.draft, name: 'onglet B' });
    const again = loadWorkspace(st);
    expect(again.status === 'ok' && again.workspace.revisions).toHaveLength(1);
  });

  it('[L1-UI-06] stockage corrompu détecté, jamais écrasé silencieusement', () => {
    const st = new MemStorage();
    st.setItem(STORAGE_KEY, '{pas du json');
    expect(loadWorkspace(st).status).toBe('corrupt');
    st.setItem(STORAGE_KEY, JSON.stringify({ format: 'kitchenos.workspace/1', projectId: 'p', revisions: [], draft: { schemaVersion: 99 } }));
    const r = loadWorkspace(st);
    expect(r.status).toBe('corrupt');
    expect(st.getItem(STORAGE_KEY)).toContain('"schemaVersion":99');
  });
});
