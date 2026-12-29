import test from 'node:test';
import assert from 'node:assert/strict';
import { separa, sconosciuti } from '../js/gusti.js';
import { normalizza, vuoto } from '../js/stato.js';
import { divieti, ingredienteVietato } from '../js/alimenti.js';
test('alimenti scritti senza virgole', () => {
  for (const [t, atteso] of [['Peperoni aglio', ['Peperoni', 'aglio']], ['Patate pasta', ['Patate', 'pasta']], ['peperoni e aglio', ['peperoni', 'aglio']], ['kiwi fragole noci', ['kiwi', 'fragole', 'noci']], ['riso, salmone', ['riso', 'salmone']], ['latte di soia', ['latte di soia']], ['patate dolci zucca', ['patate dolci', 'zucca']],
    ['burro di anacardi', ['burro di anacardi']], ['pasta e fagioli', ['pasta e fagioli']], ['frutta secca', ['frutta secca']], ['frutti di mare', ['frutti di mare']], ['tonno in scatola', ['tonno in scatola']], ['peperoni crudi', ['peperoni crudi']], ['', []], ['aglio, Aglio', ['aglio']]]) { assert.deepEqual(separa([t]), atteso, t); assert.deepEqual(separa(separa([t])), atteso, 'ripetuto: ' + t); }
});
test('dati gia\' salvati: l\'allergia senza virgole ora esclude, le ripetizioni spariscono', () => {
  const s = vuoto(); s.persone = [{ id: 'a', nome: 'A', allergeni: ['pesce'], altreAllergie: ['kiwi fragole', 'Pesce'], piace: [], nonPiace: ['Peperoni aglio'] }];
  const p = normalizza(JSON.parse(JSON.stringify(s))).persone[0]; assert.deepEqual([p.altreAllergie, p.nonPiace], [['kiwi', 'fragole'], ['Peperoni', 'aglio']]);
  for (const a of ['kiwi', 'fragole', 'merluzzo']) assert.ok(ingredienteVietato({ alimento: a }, divieti(p)), a);
});
test('scritte non riconosciute', () => {
  const piani = [{ menu: [{ opzioni: [{ ingredienti: [{ alimento: 'zuppa pronta' }] }] }], scambi: [] }];
  assert.deepEqual(sconosciuti(['peperonni', 'aglio', 'celiachia', 'zuppa', 'latte mucca'], piani), ['peperonni', 'latte mucca']);
});
