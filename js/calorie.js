// Calorie di un pasto e di un giorno, per persona. Sono approssimate: un alimento senza dato vale come uno simile, e se non basta il totale e' "almeno".
import { etaDi, minorenne, energia } from './fabbisogno.js';
import { contiene } from './testo.js';

/** Solo adulti di cui si conosce l'anno di nascita: ai minorenni non si mostrano calorie, e nel dubbio nemmeno. */
export const calorieVisibili = p => !p.riservato && etaDi(p) != null && !minorenne(p);

/** Senza quantita' o in piccole dosi non cambiano il totale. */
const TRASCURABILI = 'sale,pepe,spezie,cannella,curcuma,origano,basilico,prezzemolo,rosmarino,salvia,aglio,aceto,limone,lievito,acqua,caffe,te,tisana'.split(',');
const trascurabile = i => TRASCURABILI.some(x => contiene(i.alimento, x));

/** { kcal, parziale } di un elenco di voci gia' con le quantita' indicative; null se mancano troppi dati per dire qualcosa. */
export function caloriePasto(voci) {
  let kcal = 0, noti = 0, ignoti = 0;
  for (const v of voci) {
    if (v.scoperto) { ignoti++; continue; }
    for (const i of v.ingredienti) { const e = energia(i); if (e != null) { kcal += e; noti++; } else if (!trascurabile(i)) ignoti++; }
  }
  return noti && noti >= ignoti ? { kcal, parziale: ignoti > 0 } : null;
}
/** Somma dei pasti. Un pasto senza totale rende parziale il giorno. */
export function sommaCalorie(pasti) {
  const noti = pasti.filter(Boolean);
  return noti.length ? { kcal: noti.reduce((t, x) => t + x.kcal, 0), parziale: noti.length < pasti.length || noti.some(x => x.parziale) } : null;
}
export const testoCalorie = c => `${c.parziale ? 'almeno' : 'circa'} ${Math.round(c.kcal / 10) * 10} kcal`;
