import test from 'node:test';
import assert from 'node:assert/strict';
import { inDocumenti, daDocumenti, differenze, applica } from '../js/documenti.js';
import { validaPiano } from '../js/formato.js';
import { normalizza, vuoto } from '../js/stato.js';
import { generaMenu, aggiornato, stessoPiano } from '../js/motore.js';
import { calcolaSpesa, quantita } from '../js/spesa.js';
import { porzioniDi } from '../js/fabbisogno.js';
import { PIANO_GIORNI, PIANO_OPZIONI } from '../js/esempio.js';
const S = '2027-01-04', copia = x => JSON.parse(JSON.stringify(x));
function stato() {
  const s = vuoto(), p = (id, piano, x = {}) => ({ id, nome: id, allergeni: [], altreAllergie: [], piace: [], nonPiace: [], pianoPerGiorno: Array(7).fill(piano), ...x });
  s.persone = [p('anna', 'pa', { sesso: 'f', nascita: 1985, attivita: 'normale', altezza: 165, peso: 60, obiettivo: 'mantenere' }), p('lia', 'pl', { sesso: 'f', nascita: 2011, attivita: 'normale', condiviso: true })];
  s.piani = [{ ...validaPiano(PIANO_GIORNI).piano, id: 'pa', personaId: 'anna', spostabile: true }, { ...validaPiano(PIANO_OPZIONI).piano, id: 'pl', personaId: 'lia', spostabile: false }];
  s.eventi = [{ id: 'e1', nome: 'Cena', data: '2027-01-08', tipo: 'fuori', pasti: ['cena'], persone: ['anna'], ospiti: 0, comprare: ['torta'] }];
  s.extra = [{ id: 'x1', nome: 'sale', fatto: false }]; s.posti = { riso: 'freschi' }; s.scorte = { sale: true }; s.spuntati = { [S]: { 'freschi0|pane': { g: 80 } } };
  const n = normalizza(copia(s)); n.menu[S] = generaMenu(n, S, 1); n.menu[S].porzioni = { anna: porzioniDi(n.menu[S].giorni, n.persone[0]) };
  return n;
}
/** Come fa Firestore: campi in ordine alfabetico. */
const rimescola = x => (Array.isArray(x) ? x.map(rimescola) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, rimescola(x[k])])) : x);

test('andata e ritorno: stesso stato e menu ancora aggiornato', () => {
  const s = stato(), t = daDocumenti(rimescola(inDocumenti(s)));
  assert.deepEqual(t, s); assert.ok(aggiornato(t, S, t.menu[S])); assert.deepEqual(differenze(inDocumenti(s), inDocumenti(t)), []);
});
test('nei documenti nessun elenco dentro un elenco e nessun undefined', () => {
  const guarda = (x, dentro) => { assert.notEqual(x, undefined); if (Array.isArray(x)) { assert.ok(!dentro, 'elenco annidato'); x.forEach(y => guarda(y, true)); } else if (x && typeof x === 'object') Object.values(x).forEach(y => guarda(y, false)); };
  guarda(inDocumenti(stato()));
});
test('dati fisici, obiettivo e piano non finiscono nei documenti che vede tutta la casa', () => {
  const d = inDocumenti(stato()); assert.deepEqual(d['persone/anna/privato/fisico'], { sesso: 'f', nascita: 1985, attivita: 'normale', altezza: 165, peso: 60 }); assert.deepEqual(d['persone/anna/privato/obiettivo'], { obiettivo: 'mantenere' });
  for (const [via, x] of Object.entries(d)) if (!via.includes('/privato/')) assert.ok(!/"(peso|altezza|nascita|obiettivo|sesso|attivita)"/.test(JSON.stringify(x)), via);
});
test('si scrive solo quello che cambia: due telefoni non si sovrascrivono', () => {
  const s = stato(), base = inDocumenti(s), a = copia(s), b = copia(s);
  a.menu[S].giorni[2].lia.voci[0].nome = 'Altro'; a.spuntati[S]['settimana|riso'] = { g: 90 }; a.extra.push({ id: 'x2', nome: 'olio', fatto: false });
  b.menu[S].giorni[3].lia.voci[0].nome = 'Diverso'; b.menu[S].giorni[2].anna.voci[0].nome = 'Suo'; delete b.spuntati[S]['freschi0|pane']; b.extra[0].fatto = true; b.persone[0].peso = 61;
  const oa = differenze(base, inDocumenti(a)), ob = differenze(base, inDocumenti(b));
  assert.deepEqual(oa.find(o => o.via === 'menu/' + S).campi.map(c => c[0].join('.')), ['persone.lia.giorni.2']);
  assert.deepEqual(ob.find(o => o.via.endsWith('fisico')).campi, [[['peso'], 61]]);
  const t = daDocumenti(applica(applica(base, oa), ob)), u = daDocumenti(applica(applica(base, ob), oa)); assert.deepEqual(t, u);
  const g = t.menu[S].giorni; assert.deepEqual([g[2].lia.voci[0].nome, g[3].lia.voci[0].nome, g[2].anna.voci[0].nome], ['Altro', 'Diverso', 'Suo']);
  assert.deepEqual(t.spuntati[S], { 'settimana|riso': { g: 90 } }); assert.deepEqual(t.extra, [{ id: 'x1', nome: 'sale', fatto: true }, { id: 'x2', nome: 'olio', fatto: false }]);
});
test('documenti nuovi, vuoti e cancellati', () => {
  assert.deepEqual(differenze({}, inDocumenti(vuoto())), [{ via: 'spesa/casa', crea: { giorniFreschi: [0, 3, 6] } }]);
  const s = stato(), base = inDocumenti(s), t = copia(s); t.persone.pop(); t.piani.pop(); t.eventi = []; t.spuntati = {}; delete t.persone[0].peso;
  const ops = differenze(base, inDocumenti(t)); assert.deepEqual(ops.filter(o => o.togli).map(o => o.via).sort(), ['eventi/e1', 'persone/lia', 'persone/lia/privato/fisico', 'persone/lia/privato/obiettivo', 'piani/pl']);
  assert.deepEqual(ops.find(o => o.via === 'spesa/' + S).campi, [[['spuntati', 'freschi0|pane'], undefined]]); assert.deepEqual(ops.find(o => o.via === 'persone/anna/privato/fisico').campi, [[['peso'], undefined]]);
});
test('chi non vede il piano di un altro: menu aggiornato, stessa spesa, dati nascosti', () => {
  const s = stato(), d = inDocumenti(s); for (const via of Object.keys(d)) if (/^persone\/anna\/privato|^piani\/pa$/.test(via)) delete d[via];
  const t = daDocumenti(d, id => id !== 'anna'), righe = x => calcolaSpesa(x, S, x.menu[S]).map(l => l.voci.map(v => v.nome + ' ' + quantita(v)));
  assert.equal(t.persone[0].riservato, true); assert.equal(t.persone[0].peso, undefined); assert.ok(aggiornato(t, S, t.menu[S])); assert.deepEqual(righe(t), righe(s));
  assert.ok(differenze(d, inDocumenti(t)).every(o => !/anna\/privato|piani\/pa/.test(o.via)), 'non deve cancellare cio\' che non vede');
  t.persone[1].allergeni = ['uova']; assert.ok(!aggiornato(t, S, t.menu[S])); assert.ok(stessoPiano(t, S, t.menu[S], 'lia'));
});
test('quantita\' indicative di una persona riservata uguali a quelle vere', () => {
  const s = stato(); for (const x of s.piani) for (const m of x.menu) for (const o of m.opzioni) for (const i of o.ingredienti) { i.qta = null; i.unita = ''; }
  const n = normalizza(copia(s)); n.menu[S] = generaMenu(n, S, 1); n.menu[S].porzioni = Object.fromEntries(n.persone.map(p => [p.id, porzioniDi(n.menu[S].giorni, p)]));
  const t = daDocumenti(Object.fromEntries(Object.entries(inDocumenti(n)).filter(([v]) => !/anna\/privato|piani\/pa/.test(v))), id => id !== 'anna'), righe = x => calcolaSpesa(x, S, x.menu[S]).flatMap(l => l.voci.map(v => v.nome + ' ' + quantita(v)));
  assert.ok(righe(n).some(r => /circa/.test(r))); assert.deepEqual(righe(t), righe(n));
});
