// Valori nutrizionali e confronto fra alimenti. Senza un dato affidabile risponde null: non stima.
import { chiave, parole, radice, contiene } from './testo.js';
import { TABELLA } from './nutrienti.js';

export const NUTRIENTI = ['kcal', 'proteine', 'carboidrati', 'grassi'];
const VOCI = TABELLA.flatMap(([alias, ...v]) => alias.map(a => ({ k: chiave(a), n: parole(a).length, v }))).sort((a, b) => b.n - a.n);
// Prima del nome si ammettono solo tagli e forme: "zuppa di ceci" o "torta di mele" non sono ceci e mele.
const TAGLI = new Set(['filetto', 'filetti', 'petto', 'fesa', 'trancio', 'tranci', 'fettina', 'fettine', 'bistecca', 'carne', 'lombo', 'spezzatino', 'tagliata', 'fiocchi'].map(radice));
// Parole che cambiano i valori: se la voce della tabella non le contiene, il dato non vale.
const CAMBIANO = ['cotto', 'bollito', 'lesso', 'lessato', 'fritto', 'secco', 'essiccato', 'magro', 'light', 'impanato', 'polvere', 'affumicato', 'soffiato', 'integrale', 'farina', 'crema', 'ripieno', 'zuccherato', 'sciroppato', 'succo', 'salsiccia', 'glutine', 'scatola', 'surgelato', 'sott', 'frutta', 'dolce', 'proteico', 'scremato', 'greco', 'legumi', 'ceci', 'lenticchie', 'mais', 'riso', 'acciughe', 'sfoglia', 'frolla', 'uovo', 'uova', 'macinato', 'hamburger', 'polpette', 'aromatizzato', 'soia', 'cocco', 'mandorla'].map(radice);
// Peso di un pezzo, senza scarti. Uovo: porzione CREA. Mela, pera e arancia: LARN 2024 (150 g = un frutto medio).
// Gli altri frutti: USDA SR28, peso di un frutto (banana: frutto medio). Dove la fonte manca il confronto resta non disponibile.
const PEZZO = Object.fromEntries(Object.entries({ uovo: 50, mela: 150, pera: 150, arancia: 150, banana: 118, pesca: 130, kiwi: 69, mandarino: 76, clementina: 76, prugna: 66 }).map(([k, g]) => [chiave(k), g]));

const memo = new Map();
export function valori(nome) {
  if (!memo.has(nome)) {
    const pulito = parole(nome.replace(/senza lattosio|delattosat[oa]/gi, '')).map(radice), testo = pulito.join(' ');
    const v = VOCI.find(({ k, n }) => {
      const i = pulito.findIndex((_, j) => pulito.slice(j, j + n).join(' ') === k);
      if (i < 0 || !pulito.slice(0, i).every(p => TAGLI.has(p))) return false;
      return true;
    });
    const mie = v ? v.k.split(' ') : [];
    memo.set(nome, v && testo && !pulito.some(p => CAMBIANO.includes(p) && !mie.includes(p)) && !(contiene(nome, 'pasta fresca')) ? v.v : null);
  }
  return memo.get(nome);
}
export function grammi(ing) {
  if (ing.qta == null) return null;
  const q = ing.qtaMin ? (ing.qtaMin + ing.qta) / 2 : ing.qta; // di un intervallo si usa la media
  if (ing.unita === 'g' || ing.unita === 'ml') return q; // 1 ml di latte o bevanda = 1 g circa
  return ing.unita === 'pz' && Object.hasOwn(PEZZO, chiave(ing.alimento)) ? q * PEZZO[chiave(ing.alimento)] : null;
}
export function apporto(ing) {
  const v = valori(ing.alimento), g = grammi(ing);
  return v && g != null ? v.map(x => x * g / 100) : null;
}

/** Differenza nutrizionale fra due elenchi di ingredienti. Quelli identici non contano; null se manca un dato. */
export function differenza(prima, dopo) {
  const id = i => `${chiave(i.alimento)}|${i.qta}|${i.unita}`, resto = [...dopo], tolti = [];
  for (const i of prima) { const j = resto.findIndex(x => id(x) === id(i)); if (j >= 0) resto.splice(j, 1); else tolti.push(i); }
  const somma = [0, 0, 0, 0];
  for (const [lista, segno] of [[tolti, -1], [resto, 1]]) for (const i of lista) {
    const a = apporto(i); if (!a) return null;
    a.forEach((x, n) => { somma[n] += segno * x; });
  }
  return somma.map(Math.round);
}
/** Soglie scelte per l'app, non cliniche: servono solo a mettere in evidenza gli scarti grandi. */
export const rilevante = d => Math.abs(d[0]) > 100 || Math.abs(d[1]) > 10 || Math.abs(d[2]) > 20 || Math.abs(d[3]) > 10;
export const lontananza = d => (Math.abs(d[0]) + 4 * Math.abs(d[1]) + 4 * Math.abs(d[2]) + 9 * Math.abs(d[3])) / 40;
export function testoDifferenza(d, rispetto = 'al piano') {
  if (!d) return 'Confronto nutrizionale non disponibile';
  if (d.every(x => x === 0)) return `Valori uguali ${rispetto}`;
  const s = x => (x > 0 ? '+' : '') + x;
  return `${rilevante(d) ? (rispetto === 'al piano' ? 'Differenza rilevante' : `Differenza rilevante ${rispetto}`) : `Rispetto ${rispetto}`}: ${s(d[0])} kcal, ${NUTRIENTI.slice(1).map((n, i) => `${n} ${s(d[i + 1])} g`).join(', ')}`;
}
