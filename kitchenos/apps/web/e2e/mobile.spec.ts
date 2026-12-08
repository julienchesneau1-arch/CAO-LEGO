/** [T28] Émulation mobile (Pixel 7, Chromium) : pas de débordement horizontal, saisie possible. */
import { devices, expect, test } from '@playwright/test';
import { fillRectangle, freshRoom, SHOTS } from './helpers';

const { defaultBrowserType: _ignored, ...pixel7 } = devices['Pixel 7'];
test.use(pixel7);

const noHorizontalOverflow = () => document.documentElement.scrollWidth <= document.documentElement.clientWidth;

test('[T28] mobile : accueil et relevé sans débordement horizontal, surface calculée', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(noHorizontalOverflow)).toBe(true);
  await page.screenshot({ path: `${SHOTS}/T28-accueil-mobile.png`, fullPage: true });
  await freshRoom(page);
  await fillRectangle(page);
  await expect(page.getByTestId('area')).toHaveText('12,00 m²');
  expect(await page.evaluate(noHorizontalOverflow)).toBe(true);
  await page.screenshot({ path: `${SHOTS}/T28-releve-mobile.png`, fullPage: true });
});
