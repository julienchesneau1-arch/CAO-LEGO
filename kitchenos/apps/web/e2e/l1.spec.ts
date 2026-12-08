/**
 * Parcours L1 réels dans Chromium sur l'export statique servi en local (127.0.0.1).
 * Chaque titre porte l'identifiant d'exigence ; la matrice est générée depuis ce rapport.
 */
import { expect, test } from '@playwright/test';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { pdfText } from '../../../packages/passport/test/pdf-text';
import { fillRectangle, freshRoom, loadFixture, SHOTS, STORAGE_KEY } from './helpers';

test('[T01][T29] clavier seul : saisie des murs, surface 12,00 m², zoom du plan au clavier', async ({ page }) => {
  await freshRoom(page);
  // Atteindre le premier champ de mur par Tab uniquement (borne : 40 tabulations).
  let reached = false;
  for (let i = 0; i < 40 && !reached; i++) {
    await page.keyboard.press('Tab');
    reached = await page.getByTestId('wall-length-1').evaluate((el) => el === document.activeElement);
  }
  expect(reached).toBe(true);
  // Saisie clavier : longueur, angle (déjà 90 par gabarit), mur suivant…
  for (const v of ['4000', '3000', '4000', '3000']) {
    await page.keyboard.type(v);
    await page.keyboard.press('Tab'); // → angle
    await page.keyboard.press('Tab'); // → bouton insérer
    await page.keyboard.press('Tab'); // → bouton supprimer
    await page.keyboard.press('Tab'); // → longueur du mur suivant (ou hauteur)
  }
  await expect(page.getByTestId('area')).toHaveText('12,00 m²');
  const plan = page.getByTestId('plan');
  const before = await plan.getAttribute('viewBox');
  await plan.focus();
  await page.keyboard.press('+');
  expect(await plan.getAttribute('viewBox')).not.toBe(before);
  // Focus visible : un contour est rendu sur l'élément focalisé.
  const outline = await plan.evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(outline).not.toBe('none');
  await page.screenshot({ path: `${SHOTS}/T01-rectangle-desktop.png`, fullPage: true });
});

test('[L1-UI-04] saisie invalide signalée sur place, aucune valeur transmise', async ({ page }) => {
  await freshRoom(page);
  const f = page.getByTestId('wall-length-1');
  await f.fill('12.5');
  await expect(f).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('alert').first()).toHaveText('Entier attendu (mm)');
  await expect(page.getByTestId('area')).toHaveCount(0);
});

test('[L1-UI-01] annuler / rétablir une saisie', async ({ page }) => {
  await freshRoom(page);
  await page.getByTestId('wall-length-1').fill('4000');
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByTestId('wall-length-1')).toHaveValue('');
  await page.getByRole('button', { name: 'Rétablir' }).click();
  await expect(page.getByTestId('wall-length-1')).toHaveValue('4000');
});

test('[L1-UI-02] révision enregistrée puis reprise après rechargement', async ({ page }) => {
  await freshRoom(page);
  await fillRectangle(page);
  await page.getByRole('button', { name: 'Enregistrer la révision' }).click();
  await expect(page.getByTestId('revision-badge')).toHaveText('Révision 1 · à jour');
  await page.reload();
  await expect(page.getByTestId('status')).toContainText('Projet repris (1 révision(s))');
  await expect(page.getByTestId('wall-length-2')).toHaveValue('3000');
  await expect(page.getByTestId('revision-badge')).toHaveText('Révision 1 · à jour');
});

test('[T14][A02] budget inconnu non bloquant : le Passport PDF porte la révision figée du modèle', async ({ page }) => {
  await freshRoom(page);
  await fillRectangle(page);
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Enregistrer et générer le Passport PDF' }).click();
  const d = await dl;
  expect(d.suggestedFilename()).toBe('kitchenos-passport-r1.pdf');
  const bytes = new Uint8Array(readFileSync((await d.path())!));
  const text = pdfText(bytes).join('\n');
  expect(text).toContain('Révision figée : 1');
  expect(text).toContain('12,00 m²');
  const stored = await page.evaluate((k) => JSON.parse(window.localStorage.getItem(k)!), STORAGE_KEY);
  expect(text).toContain(stored.revisions[0].checksum.slice(0, 20));
  expect(stored.revisions[0].content.budget.envelope.kind).toBe('unknown');
});

test('[T04] écart de fermeture 150 mm affiché, mur 6 non corrigé', async ({ page }) => {
  await freshRoom(page);
  await loadFixture(page, 'F03_L_GAP');
  await expect(page.getByTestId('closure')).toHaveText('Écart de fermeture : 150 mm — non corrigé.');
  await expect(page.getByTestId('closure-gap')).toHaveCount(1);
  await expect(page.getByTestId('wall-length-6')).toHaveValue('3200');
  await expect(page.getByTestId('rule-R-ROOM-002-room-F03')).toHaveAttribute('data-status', 'FAIL');
  await page.screenshot({ path: `${SHOTS}/T04-ecart-fermeture.png`, fullPage: true });
});

test('[T05] ouverture hors mur signalée et non dessinée', async ({ page }) => {
  await freshRoom(page);
  await loadFixture(page, 'F06_OPENINGS');
  await expect(page.getByTestId('rule-R-OPEN-001-out1')).toHaveAttribute('data-status', 'FAIL');
  await expect(page.getByTestId('opening-out1')).toHaveCount(0);
  await expect(page.getByTestId('review-counts')).toContainText('aucun verdict global');
});

test('[L1-UI-05] deux onglets : le second enregistrement reçoit un conflit, rien n’est écrasé', async ({ context }) => {
  const a = await context.newPage();
  await freshRoom(a);
  const b = await context.newPage();
  await b.goto('/room/');
  await expect(b.getByTestId('status')).toContainText('Projet repris (0 révision(s))');
  await fillRectangle(a);
  await a.getByRole('button', { name: 'Enregistrer la révision' }).click();
  await expect(a.getByTestId('revision-badge')).toHaveText('Révision 1 · à jour');
  await b.getByTestId('wall-length-1').fill('5000');
  await b.getByRole('button', { name: 'Enregistrer la révision' }).click();
  await expect(b.getByTestId('status')).toContainText('Conflit : la révision 1 a été enregistrée ailleurs');
  const stored = await a.evaluate((k) => JSON.parse(window.localStorage.getItem(k)!), STORAGE_KEY);
  expect(stored.revisions).toHaveLength(1);
  expect(stored.revisions[0].content.room.walls[0].lengthMm.value).toBe(4000);
});

test('[L1-UI-06] stockage local corrompu : écran de récupération, aucune écriture', async ({ page }) => {
  await page.goto('/room/');
  await page.evaluate((k) => window.localStorage.setItem(k, '{"format":"kitchenos.workspace/1",'), STORAGE_KEY);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Projet local illisible' })).toBeVisible();
  expect(await page.evaluate((k) => window.localStorage.getItem(k), STORAGE_KEY)).toBe('{"format":"kitchenos.workspace/1",');
  await expect(page.getByRole('button', { name: 'Exporter les données brutes' })).toBeVisible();
});

test('[L1-UI-07] import JSON : export intègre accepté, export altéré refusé', async ({ page }) => {
  await freshRoom(page);
  await fillRectangle(page);
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const raw = readFileSync((await (await dl).path())!, 'utf8');
  const input = page.locator('input[type=file][accept*="json"]');
  await input.setInputFiles({ name: 'ok.json', mimeType: 'application/json', buffer: Buffer.from(raw) });
  await expect(page.getByTestId('status')).toHaveText('Dossier importé comme brouillon (non enregistré en révision).');
  const tampered = JSON.parse(raw);
  tampered.content.room.walls[0].lengthMm.value = 4100;
  await input.setInputFiles({ name: 'tampered.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(tampered)) });
  await expect(page.getByTestId('status')).toHaveText('Import refusé : export altéré (content_checksum_mismatch).');
  await expect(page.getByTestId('wall-length-1')).toHaveValue('4000');
});

test('[M05-14][M03-15][M04-14] export logiciel pro indisponible : statut honnête, dossier PDF disponible', async ({ page }) => {
  await freshRoom(page);
  await expect(page.getByTestId('integration-status')).toContainText('non disponible (intégration non qualifiée)');
  await expect(page.getByText(/winner/i)).toHaveCount(0);
  await fillRectangle(page);
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: /Passport PDF/ }).click();
  expect((await dl).suggestedFilename()).toMatch(/^kitchenos-passport-r1\.pdf$/);
});

// PNG 1×1 valide (octets construits ici, aucune image réelle).
const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

test('[M03-14] photo de référence : affichée localement, ni enregistrée ni transmise', async ({ page }) => {
  const foreign: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1:3100/') && !r.url().startsWith('blob:')) foreign.push(r.url()); });
  await freshRoom(page);
  await page.locator('input[type=file][accept^="image/"]').setInputFiles({ name: 'cuisine.png', mimeType: 'image/png', buffer: PNG_1PX });
  await expect(page.getByAltText('Référence fournie par l’utilisateur (non analysée)')).toBeVisible();
  await page.waitForTimeout(500); // laisse passer l'autosauvegarde (300 ms)
  const stored = await page.evaluate((k) => window.localStorage.getItem(k) ?? '', STORAGE_KEY);
  expect(stored).not.toContain('cuisine.png');
  expect(stored).not.toMatch(/data:image|blob:/);
  expect(foreign).toEqual([]);
});

test('[L1-NET-01] aucune requête hors de l’origine locale pendant un parcours complet', async ({ page }) => {
  const foreign: string[] = [];
  page.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://127.0.0.1:3100/') && !u.startsWith('blob:') && !u.startsWith('data:')) foreign.push(u);
  });
  await freshRoom(page);
  await fillRectangle(page);
  await loadFixture(page, 'F08_TECH');
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: /Passport PDF/ }).click();
  await dl;
  expect(foreign).toEqual([]);
});

test('[L1-PERF-01] latence saisie → plan redessiné (mesure, conteneur headless)', async ({ page, browserName }) => {
  await freshRoom(page);
  await fillRectangle(page);
  await page.evaluate(() => { window.__kosLatencies = []; });
  const f = page.getByTestId('wall-length-1');
  for (let i = 0; i < 10; i++) {
    await f.fill('');
    await f.pressSequentially('4321', { delay: 15 });
  }
  const lat = await page.evaluate(() => window.__kosLatencies ?? []);
  expect(lat.length).toBeGreaterThanOrEqual(40);
  const sorted = [...lat].sort((x, y) => x - y);
  const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)]!;
  const result = {
    measure: 'input_to_plan_layout_ms',
    environment: 'conteneur cloud headless — PAS le desktop de référence (non déclaré)',
    browser: browserName,
    samples: sorted.length,
    p50: Number(q(0.5).toFixed(2)),
    p95: Number(q(0.95).toFixed(2)),
    max: Number(sorted[sorted.length - 1]!.toFixed(2)),
    target: 'p95 < 100 ms sur desktop de référence (proposition PRD §9, non SLA)',
  };
  mkdirSync('evidence/runs', { recursive: true });
  writeFileSync('evidence/runs/perf.json', JSON.stringify(result, null, 2) + '\n');
  // Pas d'assertion de seuil : l'environnement n'est pas le desktop de référence. La valeur est consignée.
  expect(result.p95).toBeGreaterThan(0);
});
