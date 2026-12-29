import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { calcola } from '../strumenti/versione.js';
test('sw.js aggiornato (altrimenti: npm run versione) e completo', () => {
  const { versione, attuale, file } = calcola(); assert.equal(attuale, versione);
  for (const f of readdirSync(new URL('../js', import.meta.url), { recursive: true }).filter(f => f.endsWith('.js'))) assert.ok(file.includes('js/' + f), f);
});
