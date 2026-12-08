import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { sha256Hex } from '@kitchenos/domain';
import type { ProjectContent } from '@kitchenos/domain';
import { budgetAmount, content, ROOM_FIXTURES } from '@kitchenos/fixtures';
import {
  buildJsonExport,
  buildSnapshot,
  chooseScale,
  collectUnknowns,
  exportFreshness,
  renderPassportPdf,
  verifyJsonExport,
} from '../src/index';
import { pdfText } from './pdf-text';

const AT = '2026-12-08T12:00:00.000Z';

async function passport(c: ProjectContent, revision = 3) {
  const snapshot = await buildSnapshot({ projectId: 'proj-demo', revision, content: c, generatedAt: AT });
  const pdf = await renderPassportPdf(snapshot, c);
  return { snapshot, pdf };
}

/**
 * Empreinte « golden » du PDF F01 (révision 3, généré le 2026-12-08T12:00:00Z).
 * Toute modification du rendu change ces octets : mise à jour = revue humaine du PDF
 * (evidence/passport/F01.pdf) puis remplacement de la constante.
 */
const GOLDEN_F01_SHA256 = 'fe1700e08ec1e6a9ed2992f6ff301891a19ddfae1bd4a00ecd1c92658a99e886';

describe('Passport — instantané', () => {
  it('[T27] budget inconnu : listé comme inconnu, jamais 0', async () => {
    const { snapshot } = await passport(content('F09', ROOM_FIXTURES.F09_INCOMPLETE));
    expect(snapshot.budget.envelope.kind).toBe('unknown');
    expect(snapshot.unknowns.map((u) => u.path)).toContain('$.budget.envelope');
    expect(JSON.stringify(snapshot.budget)).not.toMatch(/"amountCents":0/);
  });

  it('[M05-01] budget déclaré 15 000 EUR : enregistré tel quel, aucun prix par module ni devis', async () => {
    const c = content('F01', ROOM_FIXTURES.F01_RECT, budgetAmount('F01', 15000));
    const { snapshot, pdf } = await passport(c);
    expect(snapshot.budget.envelope).toMatchObject({ kind: 'known', value: { mode: 'amount', amountCents: 1_500_000, taxBasis: 'TTC' } });
    const txt = pdfText(pdf).join('\n');
    expect(txt).toContain('15 000 EUR TTC (déclaratif, pas un devis)');
    expect(txt).not.toMatch(/prix (unitaire|par module)/i);
  });

  it('[A12][A14][M02-13] le PDF se déclare ni métré, ni devis, ni commande ; aucun statut « prêt pour exécution »', async () => {
    const { pdf } = await passport(content('F01', ROOM_FIXTURES.F01_RECT));
    const txt = pdfText(pdf).join('\n');
    expect(txt).toContain('Ce n’est ni un métré certifié, ni un devis, ni une validation de faisabilité.');
    expect(txt).toContain('le prix est exclusivement établi par le professionnel');
    expect(txt).not.toMatch(/bon de commande|commande (validée|confirmée)|prêt pour (l’|l')?exécution|bon pour exécution/i);
  });

  it('[L1-PASS-01] inconnues collectées avec chemin et motif (F06 : sens et allège)', () => {
    const u = collectUnknowns(content('F06', ROOM_FIXTURES.F06_OPENINGS));
    expect(u).toEqual(expect.arrayContaining([
      { path: '$.room.openings[1].swing', reason: 'not_measured' },
      { path: '$.room.openings[2].sillHeightMm', reason: 'not_measured' },
    ]));
  });

  it('[T17] modification après export : export identifié comme périmé', async () => {
    const c = content('F01', ROOM_FIXTURES.F01_RECT);
    const { snapshot } = await passport(c, 3);
    expect(await exportFreshness(snapshot, { revision: 3, content: c })).toEqual({ status: 'current' });
    const changed: ProjectContent = { ...c, name: `${c.name} modifié` };
    expect(await exportFreshness(snapshot, { revision: 4, content: changed })).toEqual({
      status: 'stale', exportRevision: 3, currentRevision: 4, contentChanged: true,
    });
  });

  it('[L1-PASS-02] export JSON versionné, vérifiable ; altération détectée', async () => {
    const c = content('F03', ROOM_FIXTURES.F03_L_GAP);
    const { snapshot } = await passport(c);
    const exp = await buildJsonExport(snapshot, c);
    expect(exp.format).toBe('kitchenos.passport-export/0.1');
    expect(await verifyJsonExport(exp)).toEqual({ ok: true });
    const tampered = structuredClone(exp) as typeof exp & { content: { name: string } };
    (tampered.content as { name: string }).name = 'altéré';
    expect(await verifyJsonExport(tampered)).toEqual({ ok: false, reason: 'content_checksum_mismatch' });
  });
});

describe('Passport — PDF', () => {
  it('[T14] le PDF porte la même révision et la même empreinte que le modèle', async () => {
    const c = content('F01', ROOM_FIXTURES.F01_RECT);
    const { snapshot, pdf } = await passport(c, 7);
    const txt = pdfText(pdf).join('\n');
    expect(txt).toContain(`Révision figée : 7`);
    expect(txt).toContain(snapshot.contentChecksum);
    const meta = await PDFDocument.load(pdf, { updateMetadata: false });
    expect(meta.getSubject()).toBe(snapshot.contentChecksum);
    expect(meta.getKeywords()).toContain('revision:7');
    expect(meta.getPageCount()).toBeGreaterThanOrEqual(3);
  });

  it('[T01] le plan coté imprime les cotes saisies et la surface 12,00 m²', async () => {
    const { pdf } = await passport(content('F01', ROOM_FIXTURES.F01_RECT));
    const txt = pdfText(pdf);
    expect(txt).toEqual(expect.arrayContaining(['Mur 1 : 4 000 mm', 'Mur 2 : 3 000 mm']));
    expect(txt.join('\n')).toContain('12,00 m²');
    expect(txt.join('\n')).toMatch(/Échelle 1:(20|25|50)/);
  });

  it('[T04] le PDF matérialise l’écart de 150 mm sans refermer ni corriger', async () => {
    const { pdf } = await passport(content('F03', ROOM_FIXTURES.F03_L_GAP));
    const txt = pdfText(pdf).join('\n');
    expect(txt).toContain('Écart de fermeture 150 mm — non corrigé');
    expect(txt).toContain('Mur 6 : 3 200 mm');
    expect(txt).toContain('Surface au sol : non calculée (not_closed)');
  });

  it('[L1-PASS-03] cotes inconnues imprimées « ? (inconnu) », jamais 0', async () => {
    const { pdf } = await passport(content('F09', ROOM_FIXTURES.F09_INCOMPLETE));
    const txt = pdfText(pdf).join('\n');
    expect(txt).toContain('Hauteur sous plafond : inconnue');
    expect(txt).toContain('Tracé interrompu');
    expect(txt).not.toMatch(/Mur 2 : 0 mm/);
  });

  it('[L1-PASS-04] rendu déterministe : mêmes entrées → mêmes octets (golden)', async () => {
    const c = content('F01', ROOM_FIXTURES.F01_RECT);
    const a = await passport(c);
    const b = await passport(c);
    const ha = await sha256Hex(a.pdf);
    expect(await sha256Hex(b.pdf)).toBe(ha);
    expect(ha).toBe(GOLDEN_F01_SHA256);
  });

  it('[L1-PASS-05] toutes les fixtures se rendent sans exception (y compris auto-intersectant, cm, incomplet)', async () => {
    for (const [id, room] of Object.entries(ROOM_FIXTURES)) {
      const { pdf } = await passport(content(id, room));
      expect(Buffer.from(pdf.subarray(0, 5)).toString('latin1'), id).toBe('%PDF-');
    }
  });

  it('[L1-PASS-06] échelle normalisée choisie si possible, sinon signalée « ajustée »', () => {
    expect(chooseScale(4000, 3000, { w: 700, h: 380 })).toEqual({ denominator: 25, standard: true });
    expect(chooseScale(90_000, 1000, { w: 700, h: 380 }).standard).toBe(false);
  });
});
