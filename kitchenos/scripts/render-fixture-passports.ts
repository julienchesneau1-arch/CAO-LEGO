/**
 * Génère les Passports PDF + JSON des fixtures synthétiques dans evidence/passport/.
 * Exécution : npx vitest run --config scripts/vitest.scripts.config.ts (cf. README).
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { content, ROOM_FIXTURES, budgetAmount } from '@kitchenos/fixtures';
import { buildJsonExport, buildSnapshot, renderPassportPdf } from '@kitchenos/passport';
import { it } from 'vitest';

it('render fixture passports', async () => {
  mkdirSync('evidence/passport', { recursive: true });
  for (const [id, room] of Object.entries(ROOM_FIXTURES)) {
    const short = id.split('_')[0]!;
    const c = short === 'F01' ? content(short, room, budgetAmount(short, 15000)) : content(short, room);
    const snapshot = await buildSnapshot({ projectId: `demo-${short}`, revision: 1, content: c, generatedAt: '2026-12-08T12:00:00.000Z' });
    writeFileSync(`evidence/passport/${short}.pdf`, await renderPassportPdf(snapshot, c));
    writeFileSync(`evidence/passport/${short}.json`, JSON.stringify(await buildJsonExport(snapshot, c), null, 2) + '\n');
  }
});
