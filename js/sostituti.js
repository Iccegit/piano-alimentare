// Proposte per alimenti esclusi o non graditi quando il piano non offre scambi.
// Sono suggerimenti fuori dal piano: nell'app compaiono sempre segnalati come tali.
import { chiave, contiene } from './testo.js';
import { appartiene, ingredienteVietato } from './alimenti.js';

const a = (alimento, porzione, gruppi, allergeni = [], fresco = false, unita = 'g') => ({ alimento, porzione, unita, gruppi: [gruppi], allergeni, fresco });
const PESCE = [a('merluzzo', 150, 'pesce', ['pesce'], true), a('orata', 150, 'pesce', ['pesce'], true), a('salmone', 150, 'pesce', ['pesce'], true)];
const BIANCA = [a('petto di pollo', 100, 'carne bianca', [], true), a('fesa di tacchino', 100, 'carne bianca', [], true)];
const ROSSA = [a('manzo magro', 100, 'carne rossa', [], true), a('lonza di maiale', 100, 'carne rossa', [], true)];
const LEGUMI = [a('ceci in scatola', 150, 'legumi'), a('lenticchie in scatola', 150, 'legumi'), a('fagioli in scatola', 150, 'legumi')];
const UOVA = [a('uovo', 2, 'uova', ['uova'], false, 'pz')], TOFU = [a('tofu', 100, 'legumi', ['soia'], true)];
const FORMAGGI = [a('mozzarella', 100, 'formaggi', ['latte'], true), a('ricotta', 100, 'formaggi', ['latte'], true)];
const CEREALI = [a('riso', 80, 'cereali'), a('pasta', 80, 'cereali', ['glutine']), a('quinoa', 80, 'cereali'), a('farro', 80, 'cereali', ['glutine']), a('patata', 200, 'patate')];
const PANE = [a('pane', 50, 'cereali', ['glutine'], true), a('gallette di riso', 35, 'cereali'), a('gallette di mais', 35, 'cereali')];
const COLAZIONE = [a('fiocchi di mais', 30, 'cereali'), a('fiocchi di riso', 30, 'cereali'), a("fiocchi d'avena", 30, 'cereali', ['glutine'])];
const VERDURE = [a('zucchina', 200, 'verdura', [], true), a('carota', 200, 'verdura', [], true), a('fagiolini', 200, 'verdura', [], true), a('spinaci', 200, 'verdura', [], true), a('finocchio', 200, 'verdura', [], true), a('insalata', 80, 'verdura', [], true)];
const FRUTTA = ['mela', 'pera', 'banana', 'arancia', 'kiwi'].map(n => a(n, 150, 'frutta', [], true));
const SEMI = [a('semi di zucca', 30, 'frutta a guscio'), a('mandorle', 30, 'frutta a guscio', ['guscio']), a('noci', 30, 'frutta a guscio', ['guscio'])];
const LATTE = [a('bevanda di soia', 125, 'latte', ['soia'], false, 'ml'), a("bevanda d'avena senza glutine", 125, 'latte', [], false, 'ml'), a('bevanda di riso', 125, 'latte', [], false, 'ml')];
const YOGURT = [a('yogurt di soia', 125, 'latticini', ['soia'], true), a('yogurt di cocco', 125, 'latticini', [], true)];

const uno = (...f) => i => f.some(x => contiene(i.alimento, x));
const FAMIGLIE = [
  [uno('yogurt', 'kefir', 'skyr'), 125, YOGURT],
  [uno('latte'), 125, LATTE],
  [i => appartiene(i, 'pesce') || appartiene(i, 'crostacei') || appartiene(i, 'molluschi') || uno('gamberi', 'calamari', 'polpo', 'seppia', 'cozze', 'vongole')(i), 150, [...PESCE, ...BIANCA, ...LEGUMI, ...UOVA, ...TOFU]],
  [i => appartiene(i, 'salumi'), 50, [...BIANCA, ...FORMAGGI, ...UOVA, ...LEGUMI]],
  [i => appartiene(i, 'carne bianca'), 100, [...BIANCA, ...PESCE, ...LEGUMI, ...UOVA, ...TOFU]],
  [i => appartiene(i, 'carne'), 100, [...ROSSA, ...BIANCA, ...PESCE, ...LEGUMI, ...UOVA]],
  [i => appartiene(i, 'legumi'), i => (contiene(i.alimento, 'secchi') ? 50 : 150), [...LEGUMI, ...BIANCA, ...PESCE, ...UOVA]],
  [i => appartiene(i, 'uova'), i => (i.unita === 'pz' ? 2 : 100), [...BIANCA, ...PESCE, ...LEGUMI, ...TOFU]],
  [i => appartiene(i, 'formaggi'), i => (uno('parmigiano', 'grana', 'pecorino', 'asiago', 'fontina', 'provolone')(i) ? 50 : 100), [...FORMAGGI, ...BIANCA, ...UOVA, ...LEGUMI, ...TOFU]],
  [uno("fiocchi", 'muesli', 'granola', 'corn flakes', 'cereali'), 30, COLAZIONE],
  [uno('pane', 'panino', 'cracker', 'crackers', 'fette biscottate', 'grissini', 'gallette', 'taralli', 'freselle', 'piadina'), i => (uno('cracker', 'crackers', 'fette biscottate', 'grissini', 'taralli')(i) ? 30 : contiene(i.alimento, 'gallette') ? 35 : 50), PANE],
  [uno('pasta', 'riso', 'farro', 'orzo', 'quinoa', 'cous cous', 'couscous', 'bulgur', 'spaghetti', 'penne', 'fusilli', 'patate', 'gnocchi', 'polenta'), i => (contiene(i.alimento, 'patate') ? 200 : 80), CEREALI],
  [uno('noci', 'nocciole', 'mandorle', 'pistacchi', 'anacardi', 'arachidi', 'frutta secca', 'frutta guscio'), 30, SEMI],
  [i => appartiene(i, 'frutta'), 150, FRUTTA],
  [i => appartiene(i, 'verdura'), i => (uno('insalata', 'lattuga', 'rucola', 'radicchio')(i) ? 80 : 200), VERDURE],
];
const SENZA_VERSIONE = ['farro', 'orzo', 'frumento', 'grano', 'segale', 'kamut', 'seitan', 'bulgur', 'cous cous', 'couscous', 'cuscus', 'semola', 'crusca', 'birra'];
const tondo = (q, u) => (q == null ? null : u === 'pz' ? Math.max(1, Math.round(q)) : Math.max(5, Math.round(q / 5) * 5));

/** Alternative ammesse, dalla piu' simile. `rango` cresce allontanandosi dall'alimento originale. */
export function proposte(ing, vietati) {
  const out = [], vieta = cod => vietati.some(d => d.cod === cod);
  const metti = (x, rango) => {
    if (chiave(x.alimento) === chiave(ing.alimento) || out.some(o => chiave(o.ing.alimento) === chiave(x.alimento)) || ingredienteVietato(x, vietati)) return;
    out.push({ ing: x, rango });
  };
  // Stesso alimento in versione senza glutine o senza lattosio: stessa quantita'.
  const versione = [];
  if (vieta('glutine') && !SENZA_VERSIONE.some(f => contiene(ing.alimento, f))) versione.push(['glutine', ['glutine']]);
  if (vieta('lattosio') && !vieta('latte')) versione.push(['lattosio', []]);
  for (const [nome, togli] of versione) if (ingredienteVietato(ing, vietati.filter(d => d.cod === nome))) metti({ ...ing, alimento: `${ing.alimento} senza ${nome}`, allergeni: ing.allergeni.filter(x => !togli.includes(x)) }, 0);
  const f = FAMIGLIE.find(([vale]) => vale(ing));
  if (!f) return out;
  const condimento = ing.unita === 'g' && ing.qta != null && ing.qta < 30 && appartiene(ing, 'formaggi');
  if (condimento) return out;
  const porzione = typeof f[1] === 'function' ? f[1](ing) : f[1];
  f[2].forEach(({ porzione: p, ...x }, i) => {
    if (ing.qta == null) return metti({ ...x, qta: null, unita: '' }, 1 + i);
    if (ing.unita === 'pz' && f[2] === FRUTTA) return metti({ ...x, qta: ing.qta, unita: 'pz' }, 1 + i);
    const misurabile = ing.unita === 'g' || ing.unita === 'ml' || (ing.unita === 'pz' && appartiene(ing, 'uova'));
    if (misurabile) metti({ ...x, qta: tondo(ing.qta * p / porzione, x.unita) }, 1 + i);
  });
  return out;
}
