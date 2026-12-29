import test from 'node:test';
import { componi, conIlResto, concreti } from '../js/abbinamenti.js';
import assert from 'node:assert/strict';
import { validaPiano, leggiRisposta, RICHIESTA, PASTI } from '../js/formato.js';
import { generaMenu, verifica, lunediDi, aggiungiGiorni, frequenzeDi, alternative, cottureUnite, variantiDi, fuoriPiano, firma, aggiornato, stessoPiano } from '../js/motore.js';
import { calcolaSpesa, periodi, quantita, formatta, quanto, presa } from '../js/spesa.js';
import { ALLERGENI, appartiene, divieti, ingredienteVietato, nomeVietato, repartoDi, postoDi } from '../js/alimenti.js';
import { chiave } from '../js/testo.js';
import { normalizza, vuoto } from '../js/stato.js';
import { valori, differenza, apporto, testoDifferenza, rilevante } from '../js/confronto.js';
import { proposte, DA_DEFINIRE } from '../js/sostituti.js';
import { TABELLA } from '../js/nutrienti.js';
import { PRODOTTI, MENU_RAPIDI } from '../js/mcdonalds.js';
import { totale, nonAdatto, previsto, righe } from '../js/fuori.js';
import { comune } from '../js/abbinamenti.js';
import { PIANO_GIORNI, PIANO_OPZIONI } from '../js/esempio.js';

const S = '2027-01-04';
const persona = (id, piano, x = {}) => ({ id, nome: id, allergeni: [], altreAllergie: [], piace: [], nonPiace: [], pianoPerGiorno: Array(7).fill(piano), ...x });
const piano = (id, personaId, d, x = {}) => { const r = validaPiano(d); assert.deepEqual(r.errori, []); return { ...r.piano, id, personaId, spostabile: true, ...x }; };
const base = (xa = {}, xm = {}) => ({ ...vuoto(), persone: [persona('Anna', 'p1', xa), persona('Marco', 'p2', xm)], piani: [piano('p1', 'Anna', PIANO_GIORNI), piano('p2', 'Marco', PIANO_OPZIONI)] });
const gravi = (s, m) => verifica(s, S, m).filter(a => a.grave).map(a => a.testo);
const tutti = (m, id) => m.giorni.flatMap(g => g[id].voci);
const ing = (alimento, x = {}) => ({ alimento, qta: 100, unita: 'g', gruppi: [], allergeni: [], ...x });
const vieta = (nome, p) => ingredienteVietato(ing(nome), divieti(persona('x', null, p)));

test('nomi: singolare e plurale uguali, pesca e pesce diversi', () => {
  assert.equal(chiave('Mele'), chiave('mela')); assert.equal(chiave('formaggi'), chiave('formaggio'));
  assert.equal(chiave('funghi'), chiave('fungo')); assert.notEqual(chiave('pesca'), chiave('pesce')); assert.notEqual(chiave('grana'), chiave('grano'));
});
test('allergeni riconosciuti anche se il piano non li dichiara', () => {
  assert.ok(vieta('parmigiano', { allergeni: ['latte'] })); assert.ok(vieta('gamberetti', { altreAllergie: ['crostacei'] }));
  assert.ok(vieta('pane integrale', { altreAllergie: ['celiachia'] })); assert.ok(vieta('Fragole fresche', { altreAllergie: ['fragola'] }));
  assert.ok(vieta('cioccolato al latte', { allergeni: ['latte'] })); assert.ok(vieta('yogurt senza lattosio', { allergeni: ['latte'] }));
  for (const [n, a] of [['latte di mandorla', 'latte'], ['pasta senza glutine', 'glutine'], ['grano saraceno', 'glutine'], ['pesca', 'pesce'], ['noce moscata', 'guscio'], ['polpa di pomodoro', 'molluschi'], ['petto di pollo', 'pesce']]) assert.equal(vieta(n, { allergeni: [a] }), null, n);
});
test('allergene dichiarato o nascosto nel nome del piatto', () => {
  const d = divieti(persona('x', null, { allergeni: ['guscio', 'glutine'] }));
  assert.ok(ingredienteVietato(ing('barretta', { allergeni: ['guscio'] }), d));
  assert.ok(nomeVietato({ nome: 'Riso al pesto', ingredienti: [ing('riso'), ing('basilico')] }, d));
  assert.equal(nomeVietato({ nome: 'Pasta al pomodoro', ingredienti: [ing('pasta senza glutine')] }, d), null);
});
test('importazione: accetta la risposta con testo attorno, segnala gli errori', () => {
  assert.deepEqual(leggiRisposta('Ecco:\n```json\n' + JSON.stringify(PIANO_GIORNI) + '\n```\nFatto').errori, []);
  assert.deepEqual(leggiRisposta(RICHIESTA.slice(RICHIESTA.indexOf('FORMATO'))).errori, []);
  assert.ok(leggiRisposta('{"menu":[').errori.length); assert.ok(leggiRisposta('ciao').errori.length);
  const { errori } = validaPiano({ menu: [{ giorno: 'xyz', pasto: 'boh', opzioni: [{ nome: 'x', ingredienti: [{ alimento: 'riso', qta: 'tanto' }] }] }] });
  assert.equal(errori.length, 3);
  assert.ok(validaPiano({}).errori.length);
  assert.equal(validaPiano({ menu: [{ pasto: 'cena', opzioni: [{ ingredienti: [{ alimento: 'riso', qta: '0,5', unita: 'kg' }] }] }] }).piano.menu[0].opzioni[0].ingredienti[0].qta, 500);
});
test('menu di esempio: nessun avviso, per diversi semi', () => {
  const s = base();
  for (let seme = 1; seme <= 12; seme++) assert.deepEqual(gravi(s, generaMenu(s, S, seme)), [], 'seme ' + seme);
});
test('stesso seme, stesso menu', () => { const s = base(); assert.deepEqual(generaMenu(s, S, 5), generaMenu(s, S, 5)); });
test('le giornate si spostano intere e ognuna si usa una volta', () => {
  const s = base(), m = generaMenu(s, S, 3), usati = m.giorni.map(g => g.Anna.modello);
  assert.deepEqual([...usati].sort(), [0, 1, 2, 3, 4, 5, 6]);
  s.piani[0].spostabile = false;
  assert.deepEqual(generaMenu(s, S, 3).giorni.map(g => g.Anna.modello), [0, 1, 2, 3, 4, 5, 6]);
});
test('unisce i piatti fra persone piu\' del caso senza coordinamento', () => {
  const s = base(), m = generaMenu(s, S, 1);
  const uguali = m.giorni.filter(g => { const c = id => g[id].voci.find(v => v.pasto === 'cena').nome; return c('Anna') === c('Marco'); }).length;
  assert.ok(uguali >= 3, 'cene uguali: ' + uguali);
});
test('quantita\': solo quelle del piano o degli scambi', () => {
  const s = base(), m = generaMenu(s, S, 2);
  for (const v of tutti(m, 'Anna')) {
    const o = s.piani[0].menu.flatMap(x => x.opzioni).find(x => x.nome === v.nome);
    v.ingredienti.forEach((i, n) => { if (!v.scambi.some(c => c.a === i.alimento)) assert.equal(i.qta, o.ingredienti[n].qta); });
  }
  const p = s.piani[0], r = variantiDi([{ nome: 'x', ingredienti: [ing('pasta', { qta: 120 })] }], p.scambi, persona('y', null), 'cena');
  assert.equal(r.varianti.find(v => v.ingredienti[0].alimento === 'patata').ingredienti[0].qta, 450);
});
test('allergia: usa gli scambi, altrimenti propone, senza errori', () => {
  const s = base({ allergeni: ['glutine'] }), d = divieti(s.persone[0]), m = generaMenu(s, S, 1);
  for (const v of tutti(m, 'Anna')) for (const i of v.ingredienti) assert.equal(ingredienteVietato(i, d), null, i.alimento);
  assert.ok(tutti(m, 'Anna').some(v => v.scambi.some(c => c.da === 'pane')));
  assert.equal(tutti(m, 'Anna').filter(v => v.scoperto).length, 0);
  const p = base({ allergeni: ['pesce'] }), mp = generaMenu(p, S, 1);
  const dp = divieti(p.persone[0]);
  assert.equal(tutti(mp, 'Anna').filter(v => v.scoperto).length, 0);
  assert.ok(tutti(mp, 'Anna').filter(fuoriPiano).length >= 1);
  for (const v of tutti(mp, 'Anna')) for (const i of v.ingredienti) assert.equal(ingredienteVietato(i, dp), null, i.alimento);
  assert.deepEqual(gravi(p, mp), []);
});
test('allergia aggiunta dopo: il controllo la segnala sul menu vecchio', () => {
  const s = base(), m = generaMenu(s, S, 1); s.persone[0].allergeni = ['glutine'];
  assert.ok(gravi(s, m).some(t => /contiene Glutine/.test(t))); assert.ok(!aggiornato(s, S, m));
});
test('non gradito: evitato se c\'e\' alternativa, altrimenti segnalato', () => {
  const s = base({ nonPiace: ['uova'] }, { nonPiace: ['uova', 'manzo'] }), m = generaMenu(s, S, 1);
  assert.ok(!tutti(m, 'Marco').some(v => /Frittata|Manzo/.test(v.nome)));
  assert.ok(!tutti(m, 'Anna').some(v => v.ingredienti.some(i => i.alimento === 'uovo')));
  assert.deepEqual(gravi(s, m), []);
});
test('evento fuori: niente pasto, niente spesa, frequenze ricalcolate', () => {
  const s = base(); s.eventi = [{ id: 'e', nome: 'Pizza', data: '2027-01-09', tipo: 'fuori', pasti: ['cena'], persone: [], ospiti: 0, comprare: [] }];
  const m = generaMenu(s, S, 1), prima = JSON.stringify(calcolaSpesa(s, S, m));
  for (const id of ['Anna', 'Marco']) for (const v of m.giorni[5][id].voci) if (v.pasto === 'cena') v.ingredienti = [ing('tartufo')];
  assert.equal(JSON.stringify(calcolaSpesa(s, S, m)), prima);
  assert.deepEqual(gravi(s, m), []);
});
test('ospiti: porzioni in piu\' una volta sola, e cose da comprare', () => {
  const s = { ...vuoto(), persone: [persona('A', 'p'), persona('B', 'q')] };
  const d = { menu: [{ pasto: 'cena', opzioni: [{ nome: 'Riso', ingredienti: [ing('riso')] }] }] };
  s.piani = [piano('p', 'A', d), piano('q', 'B', d)];
  s.eventi = [{ id: 'e', nome: 'Compleanno', data: S, tipo: 'ospiti', pasti: ['cena'], persone: [], ospiti: 3, comprare: ['torta'] }];
  const l = calcolaSpesa(s, S, generaMenu(s, S, 1));
  assert.equal(l[1].voci.find(v => v.nome === 'riso').q.g, 1700); assert.ok(l[0].voci.some(v => v.nome === 'torta (Compleanno)'));
});
test('spesa: i totali coincidono con il menu, freschi divisi per periodo', () => {
  const s = base(), m = generaMenu(s, S, 1), liste = calcolaSpesa(s, S, m), tot = {}, att = {};
  for (const g of m.giorni) for (const id of ['Anna', 'Marco']) for (const v of g[id].voci) for (const i of v.ingredienti) { const k = chiave(i.alimento.replace(/^olio.*/, 'olio extravergine')) + i.unita; att[k] = (att[k] || 0) + i.qta; }
  for (const l of liste) for (const v of l.voci) for (const [u, q] of Object.entries(v.q)) tot[v.k + u] = (tot[v.k + u] || 0) + q;
  assert.deepEqual(Object.entries(tot).sort(), Object.entries(att).sort());
  assert.deepEqual(liste.map(l => [l.dal, l.al]), [[0, 6], [0, 6], [0, 2], [3, 5], [6, 6]]);
  assert.ok(!liste[0].voci.some(v => /merluzzo|insalata/.test(v.nome)));
  assert.deepEqual(periodi([]), [{ dal: 0, al: 6 }]);
});
test('spunta: decade se serve piu\' quantita\'', () => {
  assert.ok(presa({ q: { g: 100 } }, { g: 100 })); assert.ok(!presa({ q: { g: 150 } }, { g: 100 })); assert.ok(presa({ q: {} }, {})); assert.ok(!presa({ q: {} }, undefined));
  assert.equal(formatta(1500, 'g'), '1,5 kg'); assert.equal(repartoDi(ing('pesca')), 'Frutta e verdura');
});
test('due piani per la stessa persona su giorni diversi, piu\' uno di sole regole', () => {
  const s = base(); s.persone = [s.persone[1]]; s.persone[0].pianoPerGiorno = ['p2', 'p1', 'p2', 'p1', 'p2', 'p1', 'p1'];
  s.piani[0].personaId = 'Marco'; s.piani.push(piano('r', 'Marco', { frequenze: [{ gruppo: 'pesce', min: 2, max: 3 }] }));
  assert.deepEqual(frequenzeDi(s, s.persone[0]).frequenze.find(f => f.gruppo === 'pesce'), { gruppo: 'pesce', min: 3, max: 3, pasti: [] });
  const m = generaMenu(s, S, 1);
  assert.deepEqual(m.giorni.map(g => g.Marco.pianoId), s.persone[0].pianoPerGiorno); assert.deepEqual(gravi(s, m), []);
  s.piani[2].frequenze[0].max = 2; assert.deepEqual(frequenzeDi(s, s.persone[0]).contrasti, ['pesce']);
});
test('piano ciclico di tre giorni copre la settimana, quello non ciclico avvisa', () => {
  const d = { ciclico: true, menu: ['lun', 'mar', 'mer'].map(giorno => ({ giorno, pasto: 'cena', opzioni: [{ nome: giorno, ingredienti: [ing('riso')] }] })) };
  const s = { ...vuoto(), persone: [persona('A', 'p')], piani: [piano('p', 'A', d)] };
  assert.ok(generaMenu(s, S, 1).giorni.every(g => g.A.voci.length)); assert.deepEqual(verifica(s, S, generaMenu(s, S, 1)), []);
  s.piani[0].ciclico = false; assert.ok(verifica(s, S, generaMenu(s, S, 1)).some(a => /giovedì, venerdì, sabato, domenica/.test(a.testo)));
});
test('vincoli impossibili: dichiarati, non nascosti', () => {
  const s = base(); s.piani[1].frequenze = [{ gruppo: 'pesce', min: 20, max: null, pasti: [] }];
  assert.ok(gravi(s, generaMenu(s, S, 1)).some(t => /almeno 20/.test(t)));
});
test('alternative e cotture unite', () => {
  const s = base(), m = generaMenu(s, S, 1), i = m.giorni[0].Marco.voci.findIndex(v => v.pasto === 'cena');
  assert.ok(alternative(s, m, 0, 'Marco', i).length >= 5); assert.ok(Array.isArray(cottureUnite(s, S, m)));
});
test('proposte per ogni allergene e per i gusti: mai vietate, mai pasti vuoti negli esempi', () => {
  for (const cod of ['glutine', 'latte', 'lattosio', 'uova', 'pesce', 'guscio', 'soia', 'solfiti']) {
    const s = base({ allergeni: [cod] }, { allergeni: [cod] }), m = generaMenu(s, S, 1), d = divieti(s.persone[0]);
    for (const id of ['Anna', 'Marco']) for (const v of tutti(m, id)) { assert.ok(!v.scoperto, cod + ' ' + id + ' ' + v.pasto); for (const i of v.ingredienti) assert.equal(ingredienteVietato(i, d), null, cod + ' ' + i.alimento); }
    assert.deepEqual(gravi(s, m), [], cod);
  }
  const s = base({ nonPiace: ['pesce', 'zucchine'] }), m = generaMenu(s, S, 1);
  assert.ok(!tutti(m, 'Anna').some(v => v.ingredienti.some(i => /merluzzo|salmone|orata|zucchin/.test(i.alimento)))); assert.deepEqual(gravi(s, m), []);
  let viste = 0;
  m.giorni.forEach((g, d) => g.Anna.voci.forEach((v, i) => { if (fuoriPiano(v)) { viste++; assert.ok(alternative(s, m, d, 'Anna', i).length >= 3); assert.ok('differenza' in v); } }));
  assert.ok(viste >= 1);
});
test('lattosio: il senza lattosio va bene, per l\'allergia al latte no', () => {
  const y = ing('yogurt', { allergeni: ['latte'] }), nomi = p => variantiDi([{ nome: 'Yogurt', ingredienti: [y] }], [], persona('x', null, p), 'colazione').varianti.map(v => v.ingredienti[0].alimento);
  assert.ok(nomi({ allergeni: ['lattosio'] }).includes('yogurt senza lattosio')); assert.ok(!nomi({ allergeni: ['latte'] }).includes('yogurt senza lattosio')); assert.ok(nomi({ allergeni: ['latte'] }).includes('yogurt di soia'));
  assert.ok(vieta('ricotta', { altreAllergie: ['lattosio'] })); assert.equal(vieta('parmigiano', { altreAllergie: ['lattosio'] }), null);
  assert.ok(ingredienteVietato(ing('barretta', { allergeni: ['lattosio'] }), divieti(persona('x', null, { allergeni: ['latte'] }))));
});
test('scorte: quantita\' mensili comprabili, olio su una riga sola', () => {
  const o = (alimento, qta, unita = 'g') => ({ alimento, qta, unita });
  const d = { menu: [{ pasto: 'cena', opzioni: [{ nome: 'x', ingredienti: [o('olio evo', 10), o('olio', 5), o('origano', 1), o('sale', null), o('pasta', 80), o('miele', 1, 'cucchiaino'), o('carota', 33), o('cipolla', 0.25, 'pz')] }] }] };
  const s = { ...vuoto(), persone: [persona('A', 'p')], piani: [piano('p', 'A', d)] }, l = calcolaSpesa(s, S, generaMenu(s, S, 1)), q = Object.fromEntries(l[1].voci.map(v => [v.nome, quantita(v, true)]));
  assert.deepEqual(q, { 'olio extravergine': '450 g', origano: '1 confezione', sale: '1 confezione', pasta: '2,4 kg', miele: '1 confezione' });
  assert.equal(quantita(l[2].voci.find(v => v.nome === 'carote')), '100 g'); assert.equal(quantita(l[0].voci.find(v => v.nome === 'cipolle')), '2 pz');
});
test('dati della prima versione ancora leggibili', () => { const { posti, scorte, ...v } = vuoto(); assert.deepEqual(normalizza({ ...v, freschi: { ris: true } }).posti, { ris: 'freschi' }); });
test('valori: solo quando il nome corrisponde davvero', () => {
  assert.deepEqual(valori('Filetto di merluzzo'), valori('merluzzo')); assert.equal(valori('petto di pollo')[1], 23.3); assert.equal(valori('pasta integrale')[0], 330); assert.ok(valori('latte senza lattosio')); assert.ok(valori('pane senza glutine')); assert.ok(valori('mele'));
  assert.notDeepEqual(valori('latte di soia'), valori('latte')); assert.notDeepEqual(valori('yogurt greco'), valori('yogurt'));
  for (const n of ['zuppa di ceci', 'torta di mele', 'ceci', 'riso cotto', 'pasta di legumi', 'biscotti senza glutine', 'cracker senza glutine', 'farina di ceci', 'pomodori secchi']) assert.equal(valori(n), null, n);
});
test('tabella: ogni nome porta alla sua riga e i valori sono coerenti', () => {
  assert.ok(TABELLA.length > 200);
  for (const [alias, ...v] of TABELLA) {
    for (const a of alias) assert.deepEqual(valori(a), v, a);
    // Senza fibra le kcal possono superare il calcolo; il contrario solo per i fattori specifici dei semi oleosi.
    const e = 4 * v[1] + 3.75 * v[2] + 9 * v[3]; assert.ok(e - v[0] <= 45 && v[0] - e <= 120, `${alias[0]}: ${v[0]} contro ${Math.round(e)}`);
  }
  assert.notDeepEqual(valori('fiocchi di latte'), valori('latte')); assert.notDeepEqual(valori('prosciutto cotto sgrassato'), valori('prosciutto cotto')); assert.equal(valori('prosciutto'), null);
});
test('confronto: conta solo cio\' che cambia, null se manca un dato', () => {
  const m = ing('merluzzo', { qta: 200 }), x = ing('barretta');
  assert.deepEqual(differenza([m, x], [ing('salmone', { qta: 200 }), x]), [228, 3, 2, 23]); assert.equal(differenza([m], [x]), null); assert.deepEqual(differenza([m, x], [x]), [-142, -34, 0, -1]);
  assert.deepEqual(apporto({ alimento: 'uova', qta: 2, unita: 'pz' }).map(Math.round), [128, 12, 0, 9]);
  assert.deepEqual(apporto({ alimento: 'mela', qta: 1, unita: 'pz' }).map(Math.round), [66, 0, 15, 0]); assert.ok(apporto({ alimento: 'banane', qta: 1, unita: 'pz' })); assert.equal(apporto({ alimento: 'finocchio', qta: 1, unita: 'pz' }), null);
  assert.ok(rilevante([252, 5, 0, 25])); assert.match(testoDifferenza([252, 5, 0, 25]), /rilevante: \+252 kcal/); assert.match(testoDifferenza(null), /non disponibile/);
});
test('proposte: quantita\' su proteine o carboidrati, calorie limitate, le piu\' vicine prima', () => {
  const p = proposte(ing('merluzzo', { qta: 200 }), divieti(persona('x', null, { allergeni: ['pesce'] })));
  assert.match(p[0].ing.alimento, /pollo|tacchino/); assert.equal(p.find(v => v.ing.alimento === 'petto di pollo').ing.qta, 145);
  for (const v of p) assert.ok(apporto(v.ing)[0] <= 142 * 1.5 + 20, v.ing.alimento);
  const r = proposte(ing('riso', { qta: 80 }), divieti(persona('x', null, { altreAllergie: ['riso'] })));
  assert.equal(r.find(v => v.ing.alimento === 'pasta').ing.qta, 90);
  const ignoto = proposte(ing('pesce misto', { qta: 200, gruppi: ['pesce'] }), divieti(persona('x', null, { allergeni: ['pesce'] })));
  assert.ok(ignoto.every(v => v.ing.qta == null)); assert.equal(formatta(null, ignoto[0].ing.unita), 'quantità da definire');
});
test('McDonald\'s: valori coerenti e completi', () => {
  assert.equal(new Set(PRODOTTI.map(p => p.id)).size, PRODOTTI.length);
  for (const p of PRODOTTI) {
    const [k, pr, c, g] = p.v; assert.ok(p.v.every(Number.isFinite) && Number.isFinite(p.sale) && p.pagina.startsWith('https://www.mcdonalds.it/'), p.id);
    assert.ok(Math.abs(k - (4 * pr + 4 * c + 9 * g)) <= Math.max(10, k * 0.04), `${p.id}: ${k} contro ${4 * pr + 4 * c + 9 * g}`);
  }
});
test('McDonald\'s: totale, allergeni ignoti mai dati per buoni, firma invariata', () => {
  assert.deepEqual(totale({ 'big-mac': 1, 'patatine-medie': 1, 'coca-cola-zero': 2, inesistente: 3 }), { v: [871, 31, 81, 45], sale: 2.6 }); assert.equal(righe({ inesistente: 1 }).length, 0);
  assert.equal(nonAdatto(PRODOTTI[0], persona('x', null, { allergeni: ['latte'] })), null); assert.deepEqual(nonAdatto(PRODOTTI[0], persona('x', null)), []);
  assert.equal(nonAdatto({ ...PRODOTTI[0], allergeni: ['latte'] }, persona('x', null, { allergeni: ['lattosio'] })).length, 1);
  assert.deepEqual(previsto([{ ingredienti: [ing('merluzzo', { qta: 200 }), ing('barretta')] }]), { v: [142, 34, 0, 1], mancano: ['barretta'] });
  const s = base(); s.eventi = [{ id: 'e', nome: 'Mc', data: S, tipo: 'fuori', pasti: ['cena'], persone: [], ospiti: 0, comprare: [] }]; const f = firma(s, S);
  s.eventi[0].ordini = { 'Anna|cena': { 'big-mac': 1 } }; assert.deepEqual(firma(s, S), f); assert.deepEqual(normalizza(JSON.parse(JSON.stringify(s))).eventi, s.eventi);
});
test('pranzo rapido: menu invariato, spesa ridotta, backup completo', () => {
  assert.deepEqual(MENU_RAPIDI.map(x => totale(x.ordine)), [{ v: [683, 30, 58, 35], sale: 2.6 }, { v: [549, 15, 64, 25], sale: 1.6 }]);
  for (const x of MENU_RAPIDI) assert.equal(righe(x.ordine).length, Object.keys(x.ordine).length);
  const s = base(), m = generaMenu(s, S, 1), id = s.persone[0].id, f = firma(s, S), somma = () => calcolaSpesa(s, S, m).flatMap(l => l.voci).reduce((n, v) => n + Object.values(v.q).reduce((a, b) => a + b, 0), 0), prima = somma();
  s.eventi = [{ id: 'r', nome: "McDonald's", data: S, tipo: 'fuori', pasti: ['pranzo'], persone: [id], ospiti: 0, comprare: [], rapido: true, ordini: { [id + '|pranzo']: { ...MENU_RAPIDI[0].ordine } } }];
  assert.deepEqual(firma(s, S), f); assert.ok(somma() < prima); assert.deepEqual(normalizza(JSON.parse(JSON.stringify(s))).eventi, s.eventi);
  delete s.eventi[0].rapido; assert.notDeepEqual(firma(s, S), f);
});
test('avvisi: indicano piatti su cui si puo\' davvero intervenire', () => {
  const s = base({}, { nonPiace: ['pasta', 'pesce'] }), m = generaMenu(s, S, 1);
  // Si forza uno squilibrio: ogni voce prende l'alternativa senza pesce, se c'e'.
  const pesce = v => v.ingredienti.some(i => i.gruppi?.includes('pesce') || /merluzzo|salmone|orata|tonno/.test(i.alimento)), a = s.persone[0].id;
  for (let g = 0; g < 7; g++) m.giorni[g][a].voci.forEach((v, i) => { if (pesce(v)) { const x = alternative(s, m, g, a, i).find(y => !y.scoperto && !pesce(y)); if (x) m.giorni[g][a].voci[i] = x; } });
  const tutti = verifica(s, S, m); let provati = 0;
  for (const x of tutti) for (const q of x.posti) { assert.ok(x.segno); assert.ok(m.giorni[q.g][q.persona].voci[q.indice]); if (/almeno/.test(x.testo)) { provati++; assert.ok(alternative(s, m, q.g, q.persona, q.indice).length > 1); } }
  assert.ok(tutti.length > 0); assert.ok(provati > 0);
});
test('ogni piatto modificato ha la differenza, anche gli scambi del piano', () => {
  const s = base({ allergeni: ['glutine'] }), m = generaMenu(s, S, 1), voci = m.giorni.flatMap(g => Object.values(g).flatMap(x => x?.voci || []));
  const cambiati = voci.filter(v => v.scambi.length); assert.ok(cambiati.some(v => !fuoriPiano(v))); assert.ok(cambiati.every(v => 'differenza' in v)); assert.ok(voci.filter(v => !v.scambi.length && !v.altroGiorno).every(v => !('differenza' in v)));
  assert.match(testoDifferenza([10, 0, 0, 0], 'alla scelta attuale'), /^Rispetto alla scelta attuale: \+10 kcal/);
});
test('pasto fuori: la frequenza mancata e\' una nota, non un errore', () => {
  const s = base(), m = generaMenu(s, S, 1), a = s.persone[0].id; assert.deepEqual(gravi(s, m), []);
  const conPesce = m.giorni.flatMap((d, g) => d[a].voci.filter(v => v.ingredienti.some(i => i.gruppi.includes('pesce'))).map(v => [g, v.pasto]));
  for (const [g, pasto] of conPesce) s.eventi.push({ id: 'x' + g + pasto, nome: "McDonald's", data: aggiungiGiorni(S, g), tipo: 'fuori', pasti: [pasto], persone: [a], ospiti: 0, comprare: [], rapido: true });
  assert.deepEqual(gravi(s, m), []); assert.ok(verifica(s, S, m).some(x => /pesce 0 volte.*Dipende dai pasti fuori casa/.test(x.testo)));
});
test('piano senza quantita\' e con intervalli', () => {
  const legge = (qta, unita = 'pz', altro = {}) => validaPiano({ menu: [{ pasto: 'merenda', opzioni: [{ nome: 'x', ingredienti: [{ alimento: 'mela', qta, unita, ...altro }] }] }] });
  const i = legge('1-2').piano.menu[0].opzioni[0].ingredienti[0]; assert.deepEqual([i.qta, i.qtaMin, quanto(i)], [2, 1, '1-2 pz']); assert.equal(Math.round(apporto(i)[0]), Math.round(apporto({ ...i, qta: 1.5, qtaMin: undefined })[0]));
  const di = legge(2, 'pz', { qtaMin: 1 }).piano.menu[0].opzioni[0].ingredienti[0]; assert.deepEqual(di, i); // il backup rilegge lo stesso valore
  assert.equal(quanto(legge('100 a 120', 'g').piano.menu[0].opzioni[0].ingredienti[0]), '100-120 g'); assert.equal(quanto(legge('1-1,5', 'kg').piano.menu[0].opzioni[0].ingredienti[0]), '1000-1500 g');
  for (const x of ['5-4', '1/2', '0-3', 'poche']) assert.ok(legge(x).errori.length, x);
  const s = base(); s.persone.length = 1; s.piani.length = 1; const senza = o => ({ ...o, ingredienti: o.ingredienti.map(q => ({ ...q, qta: null, unita: '' })) }); s.piani[0].menu = s.piani[0].menu.map(m => ({ ...m, opzioni: m.opzioni.map(senza) })); s.piani[0].scambi = [];
  const m = generaMenu(s, S, 1), usi = m.giorni.flatMap(g => g[s.persone[0].id].voci.flatMap(v => v.ingredienti)).filter(q => q.alimento === 'insalata').length, voci = calcolaSpesa(s, S, m).filter(l => l.tipo === 'freschi').flatMap(l => l.voci).filter(v => v.nome === 'insalata');
  assert.ok(usi > 0); assert.equal(voci.reduce((n, v) => n + v.q.porzioni, 0), usi); assert.ok(voci.every(v => /^(1 porzione|\d+ porzioni)$/.test(quantita(v)))); assert.deepEqual(gravi(s, m), []);
});
test('tabelle di scambio senza quantita\'', () => {
  const al = (alimento, gruppo, qta = null, unita = '', allergeni = []) => ({ alimento, qta, unita, gruppi: [gruppo], allergeni }), sola = x => ({ nome: x.alimento, ingredienti: [x] });
  const carni = [al('petto di pollo', 'carne bianca'), al('tacchino', 'carne bianca'), al('coniglio', 'carne bianca')], pesci = [al('merluzzo', 'pesce', null, '', ['pesce']), al('salmone', 'pesce', null, '', ['pesce'])];
  const d = { nome: 'P', menu: [
    { giorno: null, pasto: 'colazione', opzioni: [{ nome: 'Latte e avena', ingredienti: [al('latte parzialmente scremato', 'latte e yogurt', 1, 'tazza', ['latte']), al("fiocchi d'avena", 'cereali')] }] },
    { giorno: null, pasto: 'pranzo', componente: 'primo', opzioni: [sola(al('pasta', 'cereali', 80, 'g', ['glutine']))] },
    { giorno: null, pasto: 'cena', componente: 'secondo', opzioni: [...carni.slice(0, 2), ...pesci].map(sola) }],
  scambi: [{ nome: 'Cereali', alimenti: [al('pasta', 'cereali', null, '', ['glutine']), al('riso', 'cereali')] }, { nome: 'Carni', alimenti: carni }, { nome: 'Pesci', alimenti: pesci }], frequenze: [{ gruppo: 'pesce', min: 2, max: 4 }] };
  const { piano, errori } = validaPiano(d); assert.deepEqual(errori, []);
  const fai = altro => { const s = base(altro); s.persone.length = 1; s.piani = [{ ...piano, id: 'p1', personaId: s.persone[0].id, spostabile: true }]; return s; }, id = fai().persone[0].id;
  let s = fai(), m = generaMenu(s, S, 1); assert.deepEqual(verifica(s, S, m), []);
  const cena = m.giorni[0][id].voci.findIndex(v => v.pasto === 'cena'), alt = alternative(s, m, 0, id, cena).map(v => v.ingredienti[0].alimento);
  assert.equal(new Set(alt).size, alt.length, 'doppioni: ' + alt); assert.ok(alt.includes('coniglio')); // sta solo nella tabella
  assert.ok(m.giorni.every(g => g[id].voci.find(v => v.pasto === 'pranzo').nome === 'pasta' && !g[id].voci.find(v => v.pasto === 'pranzo').scambi.length)); // non si perde una quantita' nota senza motivo
  assert.equal(calcolaSpesa(s, S, m).flatMap(l => l.voci).filter(v => /latte/.test(v.nome)).reduce((n, v) => n + v.q.tazza, 0), 7); assert.equal(formatta(7, 'tazza'), '7 tazze'); assert.equal(formatta(1, 'tazza'), '1 tazza');
  s = fai({ allergeni: ['glutine'] }); m = generaMenu(s, S, 1); assert.deepEqual(gravi(s, m), []);
  const riso = m.giorni.map(g => g[id].voci.find(v => v.pasto === 'pranzo')); assert.ok(riso.every(v => !v.ingredienti.some(i => i.alimento === 'pasta')));
  const daTabella = alternative(s, m, 0, id, m.giorni[0][id].voci.indexOf(riso[0])).find(v => v.ingredienti[0].alimento === 'riso' && !fuoriPiano(v)); assert.equal(quanto(daTabella.ingredienti[0]), 'quantità da definire');
  assert.doesNotThrow(() => normalizza(JSON.parse(JSON.stringify(s))));
});
test('reparto dal gruppo quando il nome non e\' in elenco', () => {
  const r = (alimento, gruppo) => { const i = { alimento, gruppi: [gruppo] }; return [repartoDi(i), postoDi(i)]; };
  assert.deepEqual(r('finocchio', 'verdura'), ['Frutta e verdura', 'freschi']); assert.deepEqual(r('mango', 'frutta'), ['Frutta e verdura', 'freschi']); assert.deepEqual(r('miglio', 'cereali'), ['Dispensa', 'scorta']);
  assert.deepEqual(r('macadamia', 'frutta secca'), ['Dispensa', 'scorta']); assert.equal(r('petto di pollo', 'verdura')[0], 'Carne'); assert.equal(r('xyz', 'boh')[0], 'Altro'); assert.equal(repartoDi({ alimento: 'xyz' }), 'Altro');
});
// Piano inventato fatto di soli elenchi, come molti piani veri: categorie generiche e nessun piatto.
const voceDi = (pasto, componente, ...nomi) => ({ giorno: null, pasto, componente, opzioni: nomi.map(([n, qta, ...gruppi]) => ({ nome: n[0].toUpperCase() + n.slice(1), ingredienti: [{ alimento: n, qta, unita: 'g', gruppi }] })) });
const ELENCHI = { nome: 'Elenchi', menu: ['pranzo', 'cena'].flatMap(p => [
  voceDi(p, 'primo', ['pasta', 70, 'cereali'], ['riso', 70, 'cereali'], ['pane', 60, 'cereali'], ['patata', 200, 'patate'], ['piadina', 80, 'cereali'], ['wasa', 30, 'cereali'], ['farro', 70, 'cereali']),
  voceDi(p, 'secondo', ['carne magra', 150, 'carne bianca'], ['pesce', 180, 'pesce'], ['pesce in scatola', 70, 'pesce'], ['legumi secchi', 50, 'legumi'], ['affettato', 70, 'affettati'], ['formaggio fresco', 90, 'formaggi'], ['uovo', 120, 'uova']),
  voceDi(p, 'contorno', ['verdura', 200, 'verdura']), voceDi(p, 'condimento', ['olio extravergine di oliva', 10, 'grassi'])]),
  frequenze: [{ gruppo: 'carne bianca', min: 3, max: 4 }, { gruppo: 'pesce', min: 3 }, { gruppo: 'pesce in scatola', max: 1 }, { gruppo: 'legumi', min: 3 }, { gruppo: 'affettati', max: 1 }, { gruppo: 'pasto libero', min: 1, max: 1 }] };
const conElenchi = (x = {}) => { const { piano, errori } = validaPiano(ELENCHI); assert.deepEqual(errori, []); return { ...vuoto(), persone: [persona('a', 'e', x)], piani: [{ ...piano, id: 'e', personaId: 'a', spostabile: true }] }; };
const pastiDi = (m, id = 'a') => m.giorni.flatMap((d, g) => ['pranzo', 'cena'].map(p => ({ g, p, voci: d[id].voci.filter(v => v.pasto === p) })));

test('abbinamenti: gli alimenti sciolti diventano piatti sensati, con verdure precise e di stagione', () => {
  for (const seme of [1, 2, 3]) {
    const s = conElenchi(), m = generaMenu(s, S, seme), verdure = new Map();
    for (const { voci } of pastiDi(m)) {
      assert.match(componi(voci), /^\S.* con .* e .*/); assert.ok(!voci.some((v, i) => conIlResto(v, voci.filter((_, j) => j !== i)) < 0), componi(voci));
      const v = voci.find(x => x.componente === 'contorno').ingredienti[0]; assert.notEqual(v.alimento, 'verdura'); assert.equal(v.qta, 200); verdure.set(v.alimento, (verdure.get(v.alimento) || 0) + 1);
      assert.ok(!voci.some(fuoriPiano), 'una scelta lasciata libera dal piano non e\' una sostituzione');
    }
    assert.ok(verdure.size >= 4 && verdure.size <= 9, String(verdure.size)); assert.ok(Math.max(...verdure.values()) <= 3);
    assert.deepEqual(verifica(s, S, m).filter(a => a.grave), []);
    const lista = calcolaSpesa(s, S, m).flatMap(l => l.voci.map(v => v.nome)); for (const g of ['verdura', 'pesce', 'carne magra', 'affettato']) assert.ok(!lista.includes(g), g);
  }
  assert.ok(!concreti({ alimento: 'verdura', qta: null, gruppi: [] }, 1, []).some(i => ['zucchine', 'pomodori', 'melanzane'].includes(i.alimento))); assert.ok(concreti({ alimento: 'verdura', qta: null, gruppi: [] }, 7, []).some(i => i.alimento === 'zucchine'));
  assert.equal(concreti({ alimento: 'insalata di mare', qta: 1, gruppi: [] }, 1, []), null);
});
test('scelte dell\'app: mai allergeni, mai alimenti non graditi, gruppi del piano rispettati', () => {
  for (const cod of Object.keys(ALLERGENI)) {
    const s = conElenchi({ allergeni: [cod] }), m = generaMenu(s, S, 1), v = divieti(s.persone[0]);
    for (const { voci } of pastiDi(m)) for (const x of voci) for (const i of x.ingredienti) assert.equal(ingredienteVietato(i, v), null, cod + ' ' + i.alimento);
    assert.ok(!verifica(s, S, m).some(a => /contiene/.test(a.testo)));
  }
  const s = conElenchi({ nonPiace: ['broccoli', 'coniglio'], altreAllergie: ['carote'] }), nomi = pastiDi(generaMenu(s, S, 1)).flatMap(x => x.voci.flatMap(v => v.ingredienti.map(i => i.alimento)));
  for (const n of ['broccoli', 'coniglio', 'carote']) assert.ok(!nomi.includes(n), n);
  const c = gruppi => concreti({ alimento: 'carne magra', qta: 1, unita: 'g', gruppi }, 1, []);
  assert.ok(c(['carne bianca']).every(i => !appartiene(i, 'carne rossa'))); assert.ok(c([]).some(i => appartiene(i, 'carne rossa')) && c([]).every(i => !(appartiene(i, 'carne rossa') && appartiene(i, 'carne bianca'))));
});
test('nome del piatto: chiaro, al plurale, solo per alimenti sciolti', () => {
  const v = (alimento, ...gruppi) => ({ ingredienti: [{ alimento, gruppi }] }), olio = v('olio extravergine', 'grassi');
  assert.equal(componi([v('quinoa', 'cereali'), v('cece', 'legumi'), v('zucca', 'verdura'), olio]), 'Quinoa con ceci e zucca');
  assert.equal(componi([v('patata bianca', 'verdura'), v('orata', 'pesce'), v('finocchi', 'verdura')]), 'Orata con patate e finocchi');
  assert.equal(componi([v('pane', 'cereali'), v('pasta di legumi', 'legumi'), v('spinaci', 'verdura')]), 'Pasta di legumi con spinaci e pane');
  assert.equal(componi([v('mela', 'frutta')]), null); assert.equal(componi([{ ingredienti: [...v('pasta', 'cereali').ingredienti, ...v('ceci', 'legumi').ingredienti] }]), null);
});
test('alternative: prima quelle che stanno bene con il resto del pasto', () => {
  const s = conElenchi(), m = generaMenu(s, S, 1), { g, voci } = pastiDi(m)[0], i = m.giorni[g].a.voci.indexOf(voci[1]), resto = voci.filter(v => v !== voci[1]);
  const n = alternative(s, m, g, 'a', i).slice(0, 10).map(v => conIlResto(v, resto)); assert.ok(n[0] > 0 && !n.slice(0, 3).includes(-1), n.join());
});
test('colazione: "opzione 1" e "opzione 2" scritte come componenti tornano alternative', () => {
  const o = (nome, ...i) => ({ nome, ingredienti: i.map(a => ({ alimento: a, qta: 10, unita: 'g' })) }), menu = [
    { pasto: 'colazione', componente: 'opzione 1 - latte', opzioni: [o('Latte e avena', 'latte', 'avena'), o('Latte e mais', 'latte', 'mais')] }, { pasto: 'colazione', componente: 'opzione 1 - aggiunta', opzioni: [o('Noci', 'noci'), o('Mandorle', 'mandorle')] },
    { pasto: 'colazione', componente: 'principale', opzioni: [o('Opzione 2: pane e miele', 'pane', 'miele')] }, { pasto: 'pranzo', componente: 'primo', opzioni: [o('Riso', 'riso')] }];
  const { piano, errori } = validaPiano({ menu }); assert.deepEqual(errori, []); assert.deepEqual(piano.menu.map(m => [m.pasto, m.componente, m.opzioni.length]), [['colazione', 'principale', 5], ['pranzo', 'primo', 1]]);
  assert.deepEqual(piano.menu[0].opzioni[0].ingredienti.map(i => i.alimento), ['latte', 'avena', 'noci']); assert.equal(piano.menu[0].opzioni[0].nome, 'Opzione 1: latte e avena, noci'); assert.equal(piano.dubbi.length, 1);
  assert.deepEqual(validaPiano({ ...piano, menu: piano.menu.map(m => ({ ...m, giorno: null })) }).piano, piano, 'rileggere un piano salvato non lo cambia');
});
test('piatti riservati a un\'occasione: scelti a mano, mai proposti da soli', () => {
  const s = conElenchi(), o = (nome, a) => ({ nome, ingredienti: [{ alimento: a, qta: 50, unita: 'g', gruppi: [], allergeni: [] }] });
  s.piani[0].menu.push({ giorno: null, pasto: 'merenda', componente: 'principale', opzioni: [o('Panino con pollo (prima delle partite)', 'panino'), o('Pane e crema (occasionalmente)', 'pane'), o('Yogurt', 'yogurt'), o('Mela', 'mela')] });
  const m = generaMenu(s, S, 1), voci = m.giorni.map(d => d.a.voci.findIndex(v => v.pasto === 'merenda')); assert.ok(m.giorni.every((d, g) => ['Yogurt', 'Mela'].includes(d.a.voci[voci[g]].nome)));
  assert.ok(alternative(s, m, 0, 'a', voci[0]).some(v => /partite/.test(v.nome)));
});
test('pasto libero: nota con le istruzioni, soddisfatta da un pasto fuori', () => {
  const s = conElenchi(), m = generaMenu(s, S, 1), libero = x => verifica(x, S, m).filter(a => /liber/.test(a.testo));
  assert.equal(libero(s).length, 1); assert.ok(!libero(s)[0].grave); s.eventi.push({ id: '1', nome: 'Pizza', data: S, tipo: 'fuori', pasti: ['cena'], persone: [], ospiti: 0, comprare: [] }); assert.equal(libero(s).length, 0);
});

test('date e backup', () => {
  assert.equal(lunediDi('2027-01-10'), S); assert.equal(lunediDi(S), S);
  const s = base(); s.menu[S] = generaMenu(s, S, 1);
  assert.deepEqual(normalizza(JSON.parse(JSON.stringify(s))), s); assert.deepEqual(firma(normalizza(JSON.parse(JSON.stringify(s))), S), s.menu[S].firma);
  assert.throws(() => normalizza({})); assert.throws(() => normalizza(null)); assert.equal(PASTI.length, 6);
});
test('tempo: quattro persone sotto 5 secondi', () => {
  const s = base(); s.persone.push(persona('C', 'p3'), persona('D', 'p4')); s.piani.push({ ...s.piani[0], id: 'p3', personaId: 'C' }, { ...s.piani[1], id: 'p4', personaId: 'D' });
  const t = Date.now(), m = generaMenu(s, S, 1); console.log('ms', Date.now() - t); assert.ok(Date.now() - t < 5000); assert.deepEqual(gravi(s, m), []);
});

// ---------- quantita' indicative ----------
const F = await import('../js/fabbisogno.js'), T = await import('../js/tabelle.js');
const ANNO = new Date().getFullYear(), chi = (eta, x = {}) => ({ id: 'z', sesso: 'f', nascita: ANNO - eta, attivita: 'normale', ...x });
const cibo = (alimento, gruppi = [], x = {}) => ({ alimento, qta: null, unita: '', gruppi, allergeni: [], ...x });
/** Una settimana con pranzo e cena senza quantita'. */
const settimanaLibera = (x = {}) => Array.from({ length: 7 }, () => ({ z: { voci: ['pranzo', 'cena'].map(pasto => ({ pasto, ingredienti: [cibo('pasta', [], x), cibo('petto di pollo', ['carne bianca'], x), cibo('spinaci', ['verdura'], x)] })) } }));

test('fabbisogno: valori della tabella EFSA, null se manca un dato o eta\' fuori tabella', () => {
  assert.equal(Math.round(F.fabbisogno(chi(35))), Math.round(8.7 * T.KCAL_PER_MJ)); assert.equal(Math.round(F.fabbisogno(chi(17, { sesso: 'm', attivita: 'sportiva' }))), Math.round(13.8 * T.KCAL_PER_MJ));
  assert.equal(F.fabbisogno(chi(15, { attivita: 'sedentaria' })), F.fabbisogno(chi(15)), 'fra 10 e 17 anni EFSA non ha il livello sedentario');
  for (const p of [chi(35, { sesso: undefined }), chi(35, { attivita: undefined }), chi(35, { nascita: undefined }), chi(3), chi(85)]) assert.equal(F.fabbisogno(p), null);
  for (const s of ['m', 'f']) for (let e = 4; e <= 79; e++) assert.equal(T.ENERGIA[s].filter(([da, a]) => e >= da && e <= a).length, 1);
});
test('obiettivo: riduce solo agli adulti e mai sotto 1500 kcal; aumentare vale per tutti', () => {
  const k = p => Math.round(F.traguardo(p) - F.fabbisogno(p));
  assert.equal(k(chi(35, { obiettivo: 'dimagrire' })), -300); assert.equal(k(chi(35, { obiettivo: 'mantenere' })), 0); assert.equal(k(chi(35, { obiettivo: 'aumentare' })), 300);
  assert.equal(Math.round(F.traguardo(chi(75, { attivita: 'sedentaria', obiettivo: 'dimagrire' }))), 1500);
  for (const eta of [8, 14, 17, 18]) assert.equal(k(chi(eta, { obiettivo: 'dimagrire' })), 0);
});
test('altezza e peso: equazioni di Henry, coerenti con la media EFSA; valgono anche oltre i 79 anni', () => {
  assert.equal(Math.round(F.fabbisogno(chi(40, { altezza: 165, peso: 60 }))), Math.round((0.0342 * 60 + 2.10 * 1.65 - 0.0486) * 1.6 * T.KCAL_PER_MJ));
  for (const [eta, sesso, altezza, peso] of [[17, 'f', 163, 56], [17, 'm', 175, 65], [12, 'f', 151, 41], [35, 'm', 177, 69], [35, 'f', 164, 59], [65, 'f', 160, 56]]) { const x = chi(eta, { sesso }), r = F.fabbisogno({ ...x, altezza, peso }) / F.fabbisogno(x); assert.ok(Math.abs(r - 1) < 0.05, `${sesso} ${eta}: ${r}`); }
  assert.ok(F.fabbisogno(chi(85, { altezza: 160, peso: 55 })) > 1000); assert.equal(F.fabbisogno(chi(35, { altezza: 165 })), F.fabbisogno(chi(35)));
});
test('rimettersi in forma: poco meno, ai minorenni solo con peso noto e non basso', () => {
  const quota = p => Math.round(100 * F.traguardo(p) / F.fabbisogno(p)), o = 'forma';
  assert.equal(quota(chi(15, { obiettivo: o, altezza: 163, peso: 60 })), 95); assert.equal(quota(chi(15, { obiettivo: o })), 100); assert.equal(F.riduzioneNegata(chi(15, { obiettivo: o })), 'misure');
  assert.equal(quota(chi(15, { obiettivo: o, altezza: 163, peso: 45 })), 100); assert.equal(F.riduzioneNegata(chi(15, { obiettivo: o, altezza: 163, peso: 45 })), 'basso');
  assert.equal(quota(chi(15, { obiettivo: 'dimagrire', altezza: 163, peso: 60 })), 100); assert.equal(quota(chi(35, { obiettivo: o })), 95);
  assert.equal(F.riduzioneNegata(chi(35, { obiettivo: 'dimagrire', altezza: 170, peso: 50 })), 'basso'); assert.equal(F.riduzioneNegata(chi(35, { obiettivo: 'aumentare', altezza: 170, peso: 50 })), null);
  for (const p of [chi(15), chi(8)]) assert.ok(F.calibra(settimanaLibera(), { ...p, obiettivo: o, altezza: 150, peso: 60 }).carbo >= 1);
});
test('stima: solo dove il piano tace, con porzioni per eta\'', () => {
  const p = chi(35), q = (i, x = p, pasto = 'pranzo') => F.stima(i, x, pasto);
  assert.deepEqual(q(cibo('pasta')), { qta: 80, unita: 'g' }); assert.deepEqual(q(cibo('pasta'), chi(8)), { qta: 70, unita: 'g' }); assert.deepEqual(q(cibo('merluzzo', ['pesce']), chi(15)), { qta: 150, unita: 'g' });
  assert.equal(q(cibo('pasta', [], { qta: 60, unita: 'g' })), null); assert.equal(q(cibo('pasta', [], { unita: DA_DEFINIRE })), null); assert.equal(q(cibo('pasta'), { id: 'z' }), null);
  assert.equal(q(cibo('farina di riso')), null); assert.equal(q(cibo('latte di riso')), null); assert.equal(q(cibo('gnocchi di patate'), chi(8)), null, 'il CREA non la indica per i bambini');
  assert.equal(q(cibo('ricotta', ['formaggi freschi', 'formaggi']), p, 'merenda').qta, 50, 'mezza porzione negli spuntini');
  assert.equal(q(cibo('limone', ['frutta'])), null); assert.match(quanto({ ...cibo('ceci', ['legumi']), ...q(cibo('ceci', ['legumi'])), stimata: true }), /^circa 150 g \(ammollati o in scatola\)$/); assert.equal(q(cibo('ceci secchi', ['legumi'])).qta, 50);
  assert.equal(q(cibo('cornflakes di mais')).qta, 30); assert.equal(q(cibo('uova', ['uova'])).unita, 'pz');
});
test('calibra: la settimana si avvicina al fabbisogno, entro i limiti e senza togliere ai minorenni', () => {
  const g = settimanaLibera(), adulto = F.calibra(g, chi(35)), ragazza = F.calibra(g, chi(15));
  assert.ok(adulto.carbo > 1 && adulto.carbo <= 1.6 && adulto.proteina < adulto.carbo && adulto.media < F.fabbisogno(chi(35)));
  assert.ok(ragazza.carbo >= 1);
  const ricca = g.map(d => ({ z: { voci: [...d.z.voci, { pasto: 'merenda', ingredienti: [cibo('mandorle', [], { qta: 400, unita: 'g' })] }] } }));
  assert.equal(F.calibra(ricca, chi(15)).carbo, 1); assert.equal(F.calibra(ricca, chi(35)).carbo, 0.75);
  assert.equal(F.calibra(settimanaLibera({ qta: 30, unita: 'g' }), chi(35)).media, null, 'se il piano scrive le quantita\' non si compensa nulla');
  assert.equal(F.calibra(g, { id: 'z' }).carbo, 1);
});
test('stime nella spesa: "circa" solo dove serve; il menu non cambia e il profilo resta nel backup', () => {
  const s = conElenchi(); s.piani[0].menu.push({ giorno: null, pasto: 'merenda', componente: 'principale', opzioni: [{ nome: 'Pane', ingredienti: [cibo('pane')] }] });
  const prima = firma(s, S), m = generaMenu(s, S, 1), pane = () => calcolaSpesa(s, S, m).flatMap(l => l.voci).filter(v => v.nome === 'pane').map(v => quantita(v)).join();
  assert.doesNotMatch(pane(), /circa/); Object.assign(s.persone[0], { sesso: 'm', nascita: ANNO - 40, attivita: 'normale', obiettivo: 'mantenere', altezza: 175, peso: 70.5 });
  assert.match(pane(), /circa \d+/); assert.deepEqual(firma(s, S), prima);
  const n = normalizza(JSON.parse(JSON.stringify(s))).persone[0]; assert.deepEqual([n.sesso, n.nascita, n.attivita, n.obiettivo, n.altezza, n.peso], ['m', ANNO - 40, 'normale', 'mantenere', 175, 70.5]);
  const cattivo = normalizza({ ...JSON.parse(JSON.stringify(s)), persone: [{ ...s.persone[0], sesso: 'constructor', nascita: '1980', attivita: 'x', obiettivo: 3, altezza: 0, peso: 'x' }] }).persone[0]; assert.ok(!('altezza' in cattivo) && !('peso' in cattivo)); assert.ok(!('sesso' in cattivo) && !('nascita' in cattivo) && !('attivita' in cattivo) && !('obiettivo' in cattivo));
});

test('nomi al singolare mostrati come si dicono', () => {
  for (const [a, b] of [['pisello', 'piselli'], ['Pisello', 'Piselli'], ['cece', 'ceci'], ['oliva verde', 'olive verdi'], ['patata dolce', 'patate dolci'], ['lenticchia secca', 'lenticchie secche'], ['noce', 'noci'], ['noce moscata', 'noce moscata'], ['noce di cocco', 'noce di cocco'], ['passata di pomodoro', 'passata di pomodoro'], ['pomodoro', 'pomodori'], ['pasta', 'pasta'], ['petto di pollo', 'petto di pollo'], ['piselli', 'piselli'], ['calamaro', 'calamari']]) assert.equal(comune(a), b);
  assert.equal(comune('uovo', true), 'uovo');
  const s = base(); s.eventi = []; const nomi = (q, u) => { const m = { giorni: Array.from({ length: 7 }, (_, g) => (g ? {} : { [s.persone[0].id]: { voci: [{ pasto: 'cena', componente: 'secondo', nome: 'x', scambi: [], ingredienti: [{ alimento: 'uovo', qta: q, unita: u, gruppi: [], allergeni: [] }] }] } })) }; return calcolaSpesa(s, S, m).flatMap(l => l.voci).map(v => v.nome + '|' + v.k); };
  assert.deepEqual(nomi(1, 'pz'), ['uovo|uov']); assert.deepEqual(nomi(2, 'pz'), ['uova|uov']);
});
