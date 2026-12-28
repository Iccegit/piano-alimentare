// Proposte per alimenti esclusi o non graditi quando il piano non offre scambi.
// Sono suggerimenti fuori dal piano: nell'app compaiono sempre segnalati come tali.
// La quantita' pareggia il nutriente principale dell'originale (proteine per i secondi, carboidrati per cereali e frutta).
import { chiave, contiene } from './testo.js';
import { appartiene, ingredienteVietato } from './alimenti.js';
import { valori, apporto, differenza, lontananza } from './confronto.js';

const a = (alimento, gruppi, allergeni = [], fresco = false, unita = 'g') => ({ alimento, unita, gruppi: [gruppi], allergeni, fresco });
const PESCE = [a('merluzzo', 'pesce', ['pesce'], true), a('orata', 'pesce', ['pesce'], true), a('salmone', 'pesce', ['pesce'], true)];
const BIANCA = [a('petto di pollo', 'carne bianca', [], true), a('fesa di tacchino', 'carne bianca', [], true)];
const ROSSA = [a('manzo magro', 'carne rossa', [], true), a('lonza di maiale', 'carne rossa', [], true)];
const LEGUMI = [a('ceci in scatola', 'legumi'), a('lenticchie in scatola', 'legumi'), a('fagioli in scatola', 'legumi')];
const UOVA = [a('uovo', 'uova', ['uova'], false, 'pz')], TOFU = [a('tofu', 'legumi', ['soia'], true)];
const FORMAGGI = [a('mozzarella', 'formaggi', ['latte'], true), a('ricotta', 'formaggi', ['latte'], true)];
const CEREALI = [a('riso', 'cereali'), a('pasta', 'cereali', ['glutine']), a('quinoa', 'cereali'), a('farro', 'cereali', ['glutine']), a('patata', 'patate')];
const PANE = [a('pane', 'cereali', ['glutine'], true), a('gallette di riso', 'cereali'), a('gallette di mais', 'cereali')];
const COLAZIONE = [a('fiocchi di mais', 'cereali'), a('fiocchi di riso', 'cereali'), a("fiocchi d'avena", 'cereali', ['glutine'])];
const VERDURE = [a('zucchina', 'verdura', [], true), a('carota', 'verdura', [], true), a('fagiolini', 'verdura', [], true), a('spinaci', 'verdura', [], true), a('finocchio', 'verdura', [], true), a('insalata', 'verdura', [], true)];
const FRUTTA = ['mela', 'pera', 'banana', 'arancia', 'kiwi'].map(n => a(n, 'frutta', [], true));
const SEMI = [a('semi di zucca', 'frutta a guscio'), a('mandorle', 'frutta a guscio', ['guscio']), a('noci', 'frutta a guscio', ['guscio'])];
const LATTE = [a('bevanda di soia', 'latte', ['soia'], false, 'ml'), a("bevanda d'avena senza glutine", 'latte', [], false, 'ml'), a('bevanda di riso', 'latte', [], false, 'ml')];
const YOGURT = [a('yogurt di soia', 'latticini', ['soia'], true), a('yogurt di cocco', 'latticini', [], true)];

const uno = (...f) => i => f.some(x => contiene(i.alimento, x));
const PROTEINE = 1, CARBOIDRATI = 2, PESO = null;
const FAMIGLIE = [
  [uno('yogurt', 'kefir', 'skyr'), PESO, YOGURT],
  [uno('latte'), PESO, LATTE],
  [i => appartiene(i, 'pesce') || appartiene(i, 'crostacei') || appartiene(i, 'molluschi') || uno('gamberi', 'calamari', 'polpo', 'seppia', 'cozze', 'vongole')(i), PROTEINE, [...PESCE, ...BIANCA, ...LEGUMI, ...UOVA, ...TOFU]],
  [i => appartiene(i, 'salumi'), PROTEINE, [...BIANCA, ...FORMAGGI, ...UOVA, ...LEGUMI]],
  [i => appartiene(i, 'carne bianca'), PROTEINE, [...BIANCA, ...PESCE, ...LEGUMI, ...UOVA, ...TOFU]],
  [i => appartiene(i, 'carne'), PROTEINE, [...ROSSA, ...BIANCA, ...PESCE, ...LEGUMI, ...UOVA]],
  [i => appartiene(i, 'legumi'), PROTEINE, [...LEGUMI, ...BIANCA, ...PESCE, ...UOVA]],
  [i => appartiene(i, 'uova'), PROTEINE, [...BIANCA, ...PESCE, ...LEGUMI, ...TOFU]],
  [i => appartiene(i, 'formaggi'), PROTEINE, [...FORMAGGI, ...BIANCA, ...UOVA, ...LEGUMI, ...TOFU]],
  [uno('fiocchi', 'muesli', 'granola', 'corn flakes', 'cereali'), CARBOIDRATI, COLAZIONE],
  [uno('pane', 'panino', 'cracker', 'crackers', 'fette biscottate', 'grissini', 'gallette', 'taralli', 'freselle', 'piadina'), CARBOIDRATI, PANE],
  [uno('pasta', 'riso', 'farro', 'orzo', 'quinoa', 'cous cous', 'couscous', 'bulgur', 'spaghetti', 'penne', 'fusilli', 'patate', 'gnocchi', 'polenta'), CARBOIDRATI, CEREALI],
  [uno('noci', 'nocciole', 'mandorle', 'pistacchi', 'anacardi', 'arachidi', 'frutta secca', 'frutta guscio'), PESO, SEMI],
  [i => appartiene(i, 'frutta'), CARBOIDRATI, FRUTTA],
  [i => appartiene(i, 'verdura'), PESO, VERDURE],
];
const SENZA_VERSIONE = ['farro', 'orzo', 'frumento', 'grano', 'segale', 'kamut', 'seitan', 'bulgur', 'cous cous', 'couscous', 'cuscus', 'semola', 'crusca', 'birra'];
const tondo = (q, u) => (u === 'pz' ? Math.max(1, Math.round(q)) : Math.max(5, Math.round(q / 5) * 5));
export const DA_DEFINIRE = 'da definire';

/** Quantita' che pareggia il nutriente principale, senza superare di oltre meta' le calorie dell'originale. */
function calcola(ing, x, nutriente) {
  if (ing.qta == null) return { qta: null, unita: '' };
  const stessaMisura = ing.unita === 'g' || ing.unita === 'ml';
  if (nutriente === PESO && stessaMisura) return { qta: ing.qta, unita: ing.unita };
  const prima = apporto(ing), v = valori(x.alimento);
  if (nutriente === PESO || !prima || !v || !v[nutriente] || !prima[nutriente]) return { qta: null, unita: DA_DEFINIRE };
  let g = prima[nutriente] / v[nutriente] * 100;
  g = Math.min(g, prima[0] * 1.5 / v[0] * 100);
  return { qta: tondo(x.unita === 'pz' ? g / 50 : g, x.unita), unita: x.unita };
}

/** Alternative ammesse, dalla piu' vicina sul piano nutrizionale. `rango` 0 = stesso alimento in altra versione. */
export function proposte(ing, vietati) {
  const out = [], vieta = cod => vietati.some(d => d.cod === cod);
  const metti = (x, rango) => {
    if (chiave(x.alimento) === chiave(ing.alimento) || out.some(o => chiave(o.ing.alimento) === chiave(x.alimento)) || ingredienteVietato(x, vietati)) return;
    const d = rango ? differenza([ing], [x]) : null;
    out.push({ ing: x, rango: rango && 1 + (d ? Math.min(15, lontananza(d)) : 16) });
  };
  // Stesso alimento in versione senza glutine o senza lattosio: stessa quantita'.
  const versione = [];
  if (vieta('glutine') && !SENZA_VERSIONE.some(f => contiene(ing.alimento, f))) versione.push(['glutine', ['glutine']]);
  if (vieta('lattosio') && !vieta('latte')) versione.push(['lattosio', []]);
  for (const [nome, togli] of versione) if (ingredienteVietato(ing, vietati.filter(d => d.cod === nome))) metti({ ...ing, alimento: `${ing.alimento} senza ${nome}`, allergeni: ing.allergeni.filter(x => !togli.includes(x)) }, 0);
  const f = FAMIGLIE.find(([vale]) => vale(ing));
  // Un formaggio usato come condimento non si sostituisce con un secondo: resta "senza".
  if (!f || (ing.unita === 'g' && ing.qta != null && ing.qta < 30 && appartiene(ing, 'formaggi'))) return out;
  for (const x of f[2]) metti({ ...x, ...(ing.unita === 'pz' && f[2] === FRUTTA ? { qta: ing.qta, unita: 'pz' } : calcola(ing, x, f[1])) }, 1);
  return out.sort((p, q) => p.rango - q.rango);
}
