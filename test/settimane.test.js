import test from 'node:test';
import assert from 'node:assert/strict';
import { validaPiano } from '../js/formato.js';
import { generaMenu, verifica, alternative } from '../js/motore.js';
import { calcolaSpesa } from '../js/spesa.js';
import { normalizza, vuoto } from '../js/stato.js';
import { caloriePasto } from '../js/calorie.js';
import { calibra } from '../js/fabbisogno.js';

const S = '2026-12-28', i = (alimento, qta = 80) => ({ alimento, qta, unita: 'g' }), o = (nome, ...x) => ({ nome, ingredienti: x });
const persona = x => ({ id: 'a', nome: 'Lia', allergeni: [], altreAllergie: [], piace: [], nonPiace: [], pianoPerGiorno: Array(7).fill('b'), ...x });
const stato = (piano, x) => normalizza({ ...vuoto(), persone: [persona(x)], piani: [{ ...piano, id: 'b', personaId: 'a', spostabile: false }] });
const LIBERO = 'Pasto libero controllato: es. pizza margherita + acqua';
const D = { menu: [{ giorno: 'lun', pasto: 'pranzo', componente: 'principale', opzioni: [o('Riso e ceci (settimana 1)', i('riso'), i('ceci')), o('Pasta e tonno (settimana 2)', i('pasta'), i('tonno'))] },
  { giorno: 'sab', pasto: 'cena', componente: 'principale', opzioni: [o(LIBERO + ' (settimana 1)'), o('Pasto libero controllato: es. cena fuori (settimana 2)')] }], frequenze: [{ gruppo: 'pasto libero', min: 1, max: 1 }] };

test('due settimane: i piatti sono alternative, senza il numero nel nome', () => {
  const { piano, errori } = validaPiano(D); assert.deepEqual(errori, []); assert.deepEqual(piano.menu[0].opzioni.map(x => x.nome), ['Riso e ceci', 'Pasta e tonno']); assert.match(piano.dubbi.join(), /2 settimane/);
  const s = stato(piano), m = generaMenu(s, S, 1); assert.equal(alternative(s, m, 0, 'a', 0).length, 2); assert.deepEqual(normalizza(JSON.parse(JSON.stringify(s))).piani, s.piani);
  const voci = [1, 2].map(settimana => ({ giorno: 'lun', pasto: 'pranzo', settimana, opzioni: [o('Piatto ' + settimana, i(settimana === 1 ? 'riso' : 'pasta'))] })); assert.deepEqual(validaPiano({ menu: voci }).piano.menu.map(v => v.opzioni.length), [2]);
});
test('due settimane composte in modo diverso: si sceglie il pasto intero', () => {
  const v = (settimana, componente, ...opzioni) => ({ giorno: 'lun', pasto: 'cena', componente, settimana, opzioni }), { piano } = validaPiano({ menu: [v(1, 'principale', o('Riso e ceci', i('riso'), i('ceci'))), v(2, 'primo', o('Pane', i('pane'))), v(2, 'secondo', o('Merluzzo', i('merluzzo')), o('Uova', i('uova')))] });
  assert.equal(piano.menu.length, 1); assert.deepEqual(piano.menu[0].opzioni.map(x => x.nome), ['Riso e ceci', 'Pane, merluzzo', 'Pane, uova']);
});
test('pasto libero: accettato senza ingredienti, contato, niente spesa ne\' calorie', () => {
  const { piano } = validaPiano(D), s = stato(piano), m = generaMenu(s, S, 1), v = m.giorni[5].a.voci[0]; assert.equal(v.libero, true); assert.match(v.nome, /^Pasto libero controllato/); assert.equal(caloriePasto([v]), null);
  assert.ok(!verifica(s, S, m).some(a => /liber/.test(a.testo))); assert.ok(calcolaSpesa(s, S, m).flatMap(l => l.voci).every(x => !/pizza|liber/i.test(x.nome)));
  assert.equal(alternative(s, m, 5, 'a', 0).length, 2); assert.match(validaPiano({ menu: [{ pasto: 'cena', opzioni: [o('Minestra')] }] }).errori.join(), /non ha ingredienti/);
  const c = stato(piano, { allergeni: ['glutine', 'latte'] }), n = generaMenu(c, S, 1).giorni[5].a.voci[0]; assert.doesNotMatch(n.nome, /pizza/); assert.equal(n.libero, true);
});
test('pasto libero: le porzioni stimate non crescono per compensarlo', () => {
  const g = n => [0, 1, 2, 3, 4, 5, 6].map(d => ({ a: { voci: [d < n ? { pasto: 'cena', libero: true, ingredienti: [] } : { pasto: 'cena', ingredienti: [{ alimento: 'pasta', qta: null, unita: '', gruppi: ['cereali'] }] }] } })), p = persona({ sesso: 'f', nascita: new Date().getFullYear() - 40, attivita: 'normale' });
  assert.ok(Math.abs(calibra(g(0), p).media - calibra(g(2), p).media) < 1);
});
