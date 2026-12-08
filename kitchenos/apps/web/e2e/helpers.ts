/** Outils E2E partagés. Aucun accès réseau hors 127.0.0.1. */
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

export const STORAGE_KEY = 'kitchenos.l1.workspace';
export const SHOTS = 'evidence/screenshots';
mkdirSync(SHOTS, { recursive: true });

/** Ouvre le relevé sur un stockage local vierge. */
export async function freshRoom(page: Page): Promise<void> {
  // L'accueil ne fait que lire le stockage : on l'efface là, avant que l'éditeur ne s'ouvre.
  await page.goto('/');
  await page.evaluate((k) => window.localStorage.removeItem(k), STORAGE_KEY);
  await page.goto('/room/');
  await expect(page.getByTestId('status')).toContainText('Nouveau projet local créé');
}

/** Remplit le rectangle 4000 × 3000 du gabarit par défaut (4 murs, angles 90° présumés). */
export async function fillRectangle(page: Page): Promise<void> {
  for (const [i, v] of [4000, 3000, 4000, 3000].entries()) await page.getByTestId(`wall-length-${i + 1}`).fill(String(v));
}

export async function loadFixture(page: Page, key: string): Promise<void> {
  await page.getByLabel('Charger un exemple fictif').selectOption(key);
  await expect(page.getByTestId('status')).toContainText(`Exemple fictif ${key} chargé`);
}
