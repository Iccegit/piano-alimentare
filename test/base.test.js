import test from 'node:test';
import assert from 'node:assert/strict';
import { menuBase, baseNegata } from '../js/base.js';
import { validaPiano } from '../js/formato.js';
import { generaMenu, verifica } from '../js/motore.js';
import { calcolaSpesa } from '../js/spesa.js';
import { normalizza, vuoto } from '../js/stato.js';
import { calibra, traguardo } from '../js/fabbisogno.js';
import { divieti, ingredienteVietato, appartiene } from '../js/alimenti.js';
import { componi } from '../js/abbinamenti.js';
import { inDocumenti, daDocumenti } from '../js/documenti.js';

const anno = new Date().getFullYear(), S = '2026-12-28';
const persona = x => ({ id: 'a', nome: 'Lia', allergeni: [], altreAllergie: [], piace: [], nonPiace: [], pianoPerGiorno: Array(7).fill('b'), sesso: 'f', nascita: anno - 45, attivita: 'normale', ...x });
const stato = p => normalizza({ ...vuoto(), persone: [p], piani: [{ ...validaPiano(menuBase(p)).piano, id: 'b', personaId: 'a', base: true }] });

test('menu di base: a chi non va proposto', () => {
  assert.equal(baseNegata(persona()), null); assert.equal(baseNegata(persona({ obiettivo: 'mantenere' })), null);
  assert.equal(baseNegata(persona({ nascita: undefined })), 'profilo'); assert.equal(baseNegata(persona({ attivita: undefined })), 'profilo');
  for (const eta of [10, 17, 18]) assert.equal(baseNegata(persona({ nascita: anno - eta })), 'minorenne');
  for (const obiettivo of ['dimagrire', 'aumentare', 'forma']) assert.equal(baseNegata(persona({ obiettivo })), 'obiettivo');
  assert.equal(baseNegata(persona({ altezza: 170, peso: 48 })), 'basso'); assert.equal(baseNegata(persona({ altezza: 170, peso: 62 })), null);
});
test('menu di base: formato valido, frequenze rispettate, energia vicina al fabbisogno', () => {
  for (const x of [{ attivita: 'sedentaria' }, {}, { sesso: 'm' }, { attivita: 'sedentaria', nascita: anno - 75 }]) for (const sett of [S, '2026-07-06']) {
    const p = persona(x); assert.deepEqual(validaPiano(menuBase(p)).errori, []);
    const s = stato(p), m = generaMenu(s, sett, 1); assert.deepEqual(verifica(s, sett, m), []);
    const c = calibra(m.giorni, s.persone[0]).media / traguardo(p); assert.ok(c > 0.93 && c < 1.07, `energia ${c}`);
    assert.ok(calcolaSpesa(s, sett, m).some(l => l.voci.length > 5));
    for (const g of m.giorni) for (const pasto of ['pranzo', 'cena']) assert.ok(componi(g.a.voci.filter(v => v.pasto === pasto)));
  }
});
test('menu di base: allergie sempre rispettate', () => {
  for (const allergeni of [['glutine', 'latte'], ['pesce', 'uova', 'guscio'], ['lattosio'], ['soia', 'latte', 'pesce', 'crostacei', 'molluschi']]) {
    const s = stato(persona({ allergeni })), m = generaMenu(s, S, 1), no = divieti(s.persone[0]);
    for (const g of m.giorni) for (const v of g.a.voci) for (const i of v.ingredienti) assert.equal(ingredienteVietato(i, no), null, `${i.alimento} con ${allergeni}`);
    assert.ok(verifica(s, S, m).every(x => !x.grave));
  }
});
test('menu di base: niente carne e pesce, avvisi che parlano di linee guida', () => {
  const s = stato(persona({ nonPiace: ['carne', 'pesce'] })), m = generaMenu(s, S, 1);
  for (const g of m.giorni) for (const v of g.a.voci) assert.ok(v.ingredienti.every(i => !appartiene(i, 'carne') && !appartiene(i, 'pesce')));
  const t = verifica(s, S, m).map(x => x.testo).join(' '); assert.match(t, /linee guida ne consigliano/); assert.doesNotMatch(t, /il piano ne chiede|ha scritto il piano/);
});
test('menu di base: il segno resta nel backup e nella casa; il pane non cambia il nome del primo', () => {
  const s = stato(persona()); assert.equal(s.piani[0].base, true); assert.equal(normalizza(JSON.parse(JSON.stringify(s))).piani[0].base, true); assert.equal(daDocumenti(inDocumenti(s)).piani[0].base, true);
  const v = (alimento, gruppo) => ({ ingredienti: [{ alimento, gruppi: [gruppo] }] });
  assert.equal(componi([v('pasta', 'cereali'), v('pane', 'cereali'), v('ceci', 'legumi'), v('zucca', 'verdura')]), 'Pasta con ceci e zucca');
  assert.equal(componi([v('pane', 'cereali'), v('ricotta', 'formaggi'), v('zucca', 'verdura')]), 'Ricotta con zucca e pane');
});
