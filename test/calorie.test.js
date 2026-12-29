import test from 'node:test';
import assert from 'node:assert/strict';
import { calorieVisibili, caloriePasto, sommaCalorie, testoCalorie } from '../js/calorie.js';

const anno = new Date().getFullYear(), v = (...x) => ({ ingredienti: x.map(([alimento, qta, unita = 'g']) => ({ alimento, qta, unita, gruppi: [] })) });
test('calorie: a chi si mostrano', () => {
  assert.equal(calorieVisibili({ nascita: anno - 40 }), true);
  for (const p of [{}, { nascita: anno - 17 }, { nascita: anno - 18 }, { nascita: anno - 40, riservato: true }]) assert.equal(calorieVisibili(p), false);
});
test('calorie: circa, almeno, o niente', () => {
  const a = caloriePasto([v(['pasta', 80], ['sale', null, ''])]); assert.equal(a.parziale, false); assert.ok(a.kcal > 260 && a.kcal < 300); assert.match(testoCalorie(a), /^circa 2\d0 kcal$/);
  assert.match(testoCalorie(caloriePasto([v(['pasta', 80], ['cosa ignota', 50])])), /^almeno/);
  assert.equal(caloriePasto([v(['cosa ignota', 50])]), null); assert.equal(caloriePasto([v(['pasta', null, ''])]), null);
  assert.equal(caloriePasto([v(['pasta', 80]), { scoperto: true, ingredienti: [] }]).parziale, true);
  const noci = caloriePasto([v(['noci', 7.5, 'pz'])]).kcal, trenta = caloriePasto([v(['noci', 30])]).kcal; assert.ok(Math.abs(noci - trenta) < 1);
});
test('calorie: il giorno somma i pasti', () => {
  assert.deepEqual(sommaCalorie([{ kcal: 300, parziale: false }, { kcal: 500, parziale: false }]), { kcal: 800, parziale: false });
  assert.deepEqual(sommaCalorie([{ kcal: 300, parziale: false }, null]), { kcal: 300, parziale: true }); assert.equal(sommaCalorie([null]), null); assert.equal(sommaCalorie([]), null);
});
