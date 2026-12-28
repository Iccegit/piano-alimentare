// Pasti da McDonald's: totale di un ordine, allergeni e confronto con il pasto previsto dal piano.
import { divieti } from './alimenti.js';
import { apporto } from './confronto.js';
import { PRODOTTI } from './mcdonalds.js';

const PER_ID = new Map(PRODOTTI.map(p => [p.id, p]));
export const prodotto = id => PER_ID.get(id);
/** Righe [prodotto, numero] di un ordine; i prodotti non piu' in tabella vengono ignorati. */
export const righe = ordine => Object.entries(ordine || {}).filter(([id, n]) => PER_ID.has(id) && n > 0).map(([id, n]) => [PER_ID.get(id), n]);
export function totale(ordine) {
  const t = [0, 0, 0, 0]; let sale = 0;
  for (const [p, n] of righe(ordine)) { p.v.forEach((x, i) => { t[i] += x * n; }); sale += (p.sale || 0) * n; }
  return { v: t.map(Math.round), sale: Math.round(sale * 10) / 10 };
}
/** Allergeni della persona dichiarati nel prodotto. `null` se la scheda non li riporta: non e' un via libera. */
export function nonAdatto(p, persona) {
  const d = divieti(persona);
  if (!d.length) return [];
  if (!p.allergeni) return null;
  return d.filter(x => x.cod && [x.cod, ...x.anche].some(c => p.allergeni.includes(c))).map(x => x.nome);
}
/** Allergie scritte a mano: la scheda allergeni non le copre. */
export const daVerificare = persona => divieti(persona).filter(d => !d.cod).map(d => d.nome);
/** Valori del pasto previsto; `mancano` elenca gli alimenti senza dato. */
export function previsto(voci) {
  const v = [0, 0, 0, 0], mancano = [];
  for (const i of voci.flatMap(x => x.ingredienti)) { const a = apporto(i); if (a) a.forEach((x, n) => { v[n] += x; }); else mancano.push(i.alimento); }
  return { v: v.map(Math.round), mancano };
}
