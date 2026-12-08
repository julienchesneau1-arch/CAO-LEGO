import { describe, expect, it } from 'vitest';
import { content, ROOM_FIXTURES } from '@kitchenos/fixtures';
import { initialState, reducer } from './editor-state';
import type { EditorState } from './editor-state';

const t = (s: number) => new Date(Date.UTC(2026, 11, 8, 10, 0, s)).toISOString();
const len = (s: EditorState, i: number) => {
  const m = s.content.room.walls[i]!.lengthMm;
  return m.kind === 'known' ? m.value : null;
};

describe('éditeur — réducteur pur', () => {
  it('[L1-UI-01] annuler / refaire restaurent exactement l’état précédent', () => {
    let s = initialState(content('F01', ROOM_FIXTURES.F01_RECT));
    s = reducer(s, { type: 'wallLength', index: 0, value: 4100, at: t(0) });
    s = reducer(s, { type: 'ceiling', value: 2400, at: t(5) });
    expect(len(s, 0)).toBe(4100);
    s = reducer(s, { type: 'undo' });
    s = reducer(s, { type: 'undo' });
    expect(len(s, 0)).toBe(4000);
    expect(s.content).toEqual(content('F01', ROOM_FIXTURES.F01_RECT));
    s = reducer(s, { type: 'redo' });
    expect(len(s, 0)).toBe(4100);
  });

  it('[L1-UI-01b] frappes successives d’un même champ regroupées (< 1,5 s) en une entrée', () => {
    let s = initialState(content('F01', ROOM_FIXTURES.F01_RECT));
    // Frappes espacées d'1 s : regroupées en une seule entrée.
    for (const [i, v] of [4, 41, 410, 4100].entries()) s = reducer(s, { type: 'wallLength', index: 0, value: v, at: t(i) });
    expect(s.past).toHaveLength(1);
    // Nouvelle saisie du même champ 2 s plus tard : nouvelle entrée.
    s = reducer(s, { type: 'wallLength', index: 0, value: 4200, at: t(5) });
    expect(s.past).toHaveLength(2);
    s = reducer(s, { type: 'undo' });
    expect(len(s, 0)).toBe(4100);
    s = reducer(s, { type: 'undo' });
    expect(len(s, 0)).toBe(4000);
  });

  it('[L1-UI-02b] champ vidé → inconnu (jamais 0), provenance utilisateur horodatée', () => {
    let s = initialState(content('F01', ROOM_FIXTURES.F01_RECT));
    s = reducer(s, { type: 'wallLength', index: 1, value: null, at: t(0) });
    const w = s.content.room.walls[1]!;
    expect(w.lengthMm.kind).toBe('unknown');
    expect(w.lengthMm.provenance).toMatchObject({ sourceType: 'user_input', enteredBy: 'client', enteredAt: t(0) });
  });

  it('[L1-UI-03b] suppression d’un mur : ses ouvertures sont retirées, jamais réaffectées ailleurs', () => {
    let s = initialState(content('F01', ROOM_FIXTURES.F01_RECT));
    s = reducer(s, { type: 'removeWall', index: 2 }); // w3 porte door1
    expect(s.content.room.openings.map((o) => o.id)).toEqual(['win1']);
    expect(s.content.room.walls.map((w) => w.label)).toEqual(['Mur 1', 'Mur 2', 'Mur 3']);
    expect(reducer(s, { type: 'removeWall', index: 0 })).toBe(s); // minimum 3 murs
  });

  it('[M02-03] élément retiré par l’utilisateur jamais réinséré automatiquement', () => {
    let s = initialState(content('F08', ROOM_FIXTURES.F08_TECH));
    s = reducer(s, { type: 'removeObstacle', id: 'rad1' });
    s = reducer(s, { type: 'wallLength', index: 0, value: 4200, at: t(0) });
    s = reducer(s, { type: 'ceiling', value: 2600, at: t(9) });
    expect(s.content.room.obstacles.map((o) => o.id)).toEqual(['sink0']);
  });
});
