// Formato del piano importato: lettura, controllo e pulizia.
import { chiave, parole } from './testo.js';

export const GIORNI = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
export const PASTI = ['colazione', 'spuntino', 'pranzo', 'merenda', 'cena', 'dopocena'];
export const NOMI_PASTI = { colazione: 'Colazione', spuntino: 'Spuntino', pranzo: 'Pranzo', merenda: 'Merenda', cena: 'Cena', dopocena: 'Dopo cena' };
const UNITA = { g: ['g', 1], gr: ['g', 1], grammi: ['g', 1], kg: ['g', 1000], ml: ['ml', 1], cl: ['ml', 10], dl: ['ml', 100], l: ['ml', 1000], pz: ['pz', 1], pezzo: ['pz', 1], pezzi: ['pz', 1] };

const testo = (v, max = 200) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, max) : '');
const lista = v => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]);
const testi = v => lista(v).map(x => testo(x, 500)).filter(Boolean);

function giorno(v, dove, errori) {
  if (v == null || v === '') return null;
  const breve = x => (parole(x)[0] || '').slice(0, 3), n = breve(v);
  const i = GIORNI.findIndex(g => breve(g) === n);
  if (i < 0) errori.push(`${dove}: giorno "${testo(v)}" non riconosciuto`);
  return i < 0 ? null : i;
}
function pasto(v, dove, errori) {
  const t = testo(v).toLowerCase();
  const p = PASTI.includes(t) ? t : /dopo/.test(t) ? 'dopocena' : /pomerig|merend/.test(t) ? 'merenda' : /spuntin|mattin/.test(t) ? 'spuntino' : PASTI.find(x => t.includes(x));
  if (!p) errori.push(`${dove}: pasto "${t}" non riconosciuto`);
  return p;
}
function alimento(a, dove, errori) {
  const nome = testo(a?.alimento);
  if (!chiave(nome)) { errori.push(`${dove}: manca il nome di un alimento`); return null; }
  let qta = null, unita = '', qtaMin = null;
  if (a.qta != null && a.qta !== '') {
    // Intervallo ("4-5 noci"): vale la quantita' piu' alta, quella piu' bassa resta accanto.
    const num = x => Number(String(x).trim().replace(',', '.')), r = typeof a.qta === 'string' && a.qta.trim().match(/^(\d+(?:[.,]\d+)?)\s*(?:-|\u2013|\ba\b)\s*(\d+(?:[.,]\d+)?)$/i);
    const n = num(r ? r[2] : a.qta), minimo = r ? num(r[1]) : a.qtaMin == null ? null : num(a.qtaMin);
    if (!Number.isFinite(n) || n <= 0 || (minimo != null && !(minimo > 0 && minimo < n))) errori.push(`${dove}, ${nome}: quantità "${testo(a.qta)}" non valida`);
    else {
      const u = testo(a.unita, 40).toLowerCase() || 'pz';
      const [base, f] = Object.hasOwn(UNITA, u) ? UNITA[u] : [u, 1];
      qta = Math.round(n * f * 100) / 100; unita = base; if (minimo != null) qtaMin = Math.round(minimo * f * 100) / 100;
    }
  }
  const out = { alimento: nome, qta, unita, gruppi: testi(a.gruppi ?? a.gruppo), allergeni: testi(a.allergeni) };
  if (qtaMin != null) out.qtaMin = qtaMin;
  if (typeof a.fresco === 'boolean') out.fresco = a.fresco;
  if (testo(a.reparto)) out.reparto = testo(a.reparto);
  return out;
}
const alimenti = (v, dove, errori) => lista(v).map(a => alimento(a, dove, errori)).filter(Boolean);

/** Restituisce { piano, errori }. Il piano si puo' usare solo se `errori` e' vuoto. */
export function validaPiano(d) {
  const errori = [];
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { piano: null, errori: ['Il testo non contiene un piano'] };
  const menu = [];
  for (const [i, v] of lista(d.menu).entries()) {
    const dove = `Menu, voce ${i + 1}`;
    const g = giorno(v?.giorno, dove, errori), p = pasto(v?.pasto, dove, errori);
    const componente = testo(v?.componente, 60).toLowerCase() || 'principale';
    const opzioni = lista(v?.opzioni).map(o => {
      const ingredienti = alimenti(o?.ingredienti, dove, errori);
      if (!ingredienti.length) errori.push(`${dove}: l'opzione "${testo(o?.nome)}" non ha ingredienti`);
      return { nome: testo(o?.nome) || ingredienti.map(x => x.alimento).join(', '), ingredienti };
    });
    if (!opzioni.length) errori.push(`${dove}: nessuna opzione`);
    // Voci con stesso giorno, pasto e componente sono alternative fra loro.
    const gia = menu.find(m => m.giorno === g && m.pasto === p && m.componente === componente);
    if (gia) gia.opzioni.push(...opzioni); else menu.push({ giorno: g, pasto: p, componente, opzioni });
  }
  const scambi = lista(d.scambi).map((s, i) => {
    const dove = `Scambi, tabella ${i + 1}`;
    const a = alimenti(s?.alimenti, dove, errori);
    if (a.length < 2) errori.push(`${dove}: servono almeno due alimenti`);
    if (a.some(x => x.qta == null)) errori.push(`${dove}: ogni alimento deve avere la quantità`);
    return { nome: testo(s?.nome) || `Tabella ${i + 1}`, pasti: lista(s?.pasti).map(p => pasto(p, dove, errori)).filter(Boolean), alimenti: a };
  });
  const frequenze = lista(d.frequenze).map((f, i) => {
    const dove = `Frequenze, voce ${i + 1}`, gruppo = testo(f?.gruppo);
    const num = v => (v == null || v === '' ? null : Number(v));
    const min = num(f?.min), max = num(f?.max);
    if (!chiave(gruppo)) errori.push(`${dove}: manca il gruppo`);
    if ([min, max].some(n => n != null && (!Number.isInteger(n) || n < 0)) || (min == null && max == null) || (min != null && max != null && min > max)) errori.push(`${dove} (${gruppo}): minimo o massimo non validi`);
    return { gruppo, min, max, pasti: lista(f?.pasti).map(p => pasto(p, dove, errori)).filter(Boolean) };
  });
  if (!menu.length && !scambi.length && !frequenze.length) errori.push('Il piano è vuoto');
  return { errori, piano: { nome: testo(d.nome, 80) || 'Piano', ciclico: d.ciclico === true, menu, scambi, frequenze, note: testi(d.note), dubbi: testi(d.dubbi) } };
}

/** Legge la risposta incollata dalla chat, anche con testo o recinti di codice attorno. */
export function leggiRisposta(t) {
  const s = String(t), a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b < a) return { piani: [], errori: ['Non trovo il piano nel testo: copia tutta la risposta di Claude'] };
  let d;
  try { d = JSON.parse(s.slice(a, b + 1)); }
  catch { return { piani: [], errori: ['Il testo è incompleto o rovinato: ricopia tutta la risposta, dalla prima { all\'ultima }'] }; }
  const ris = (Array.isArray(d.piani) ? d.piani : [d]).map(validaPiano);
  return { piani: ris.map(r => r.piano).filter(Boolean), errori: ris.length ? ris.flatMap(r => r.errori) : ['Nessun piano nel testo'] };
}

export const RICHIESTA = `Ti allego un piano alimentare scritto da un professionista (PDF o foto). Trascrivilo nel formato JSON qui sotto, senza modificarlo.

REGOLE
- Trascrivi solo quello che c'è scritto. Non aggiungere, correggere, completare o consigliare nulla.
- Se una quantità manca o è "q.b.", metti "qta": null. Se è un intervallo (es. 4-5 noci) scrivi "qta": "4-5". Se qualcosa è illeggibile o ambiguo, non indovinare: descrivilo in "dubbi".
- Non riportare nome, dati anagrafici, peso, misure o diagnosi, e neanche link, codici sconto o pubblicità.
- Se il piano ha sia elenchi di scelta sia una settimana di esempio, in "menu" metti solo gli elenchi, con "giorno": null. Non trascrivere l'esempio: segnala in "dubbi" che c'è.
- Consegna il JSON completo come file scaricabile di nome piano.json. Solo se non puoi creare file, scrivilo in un unico blocco di codice.
- Scrivilo compatto, senza rientri, e ometti gli elenchi vuoti. Non abbreviare e non saltare nessun pasto.

CAMPI
- "menu": una voce per ogni pasto previsto.
  - "giorno": lun, mar, mer, gio, ven, sab, dom. Usa null se la voce vale per tutti i giorni. Se il piano dice "Giorno 1, 2, 3..." usa lun, mar, mer... e metti "ciclico": true se le giornate vanno ripetute a rotazione.
  - "pasto": colazione, spuntino (mattina), pranzo, merenda (pomeriggio), cena, dopocena.
  - "componente": le voci con componenti diversi si mangiano INSIEME nello stesso pasto (es. "primo", "secondo", "contorno", "pane", "frutta"). Se il pasto è un piatto unico usa "principale".
  - "opzioni": le ALTERNATIVE tra cui se ne sceglie una sola.
  - Alimenti che vanno insieme nella stessa opzione stanno in "ingredienti".
- "scambi": tabelle di equivalenza. Ogni alimento con la sua quantità equivalente. "pasti" solo se la tabella vale per certi pasti, altrimenti [].
- "frequenze": volte a settimana per gruppo. "min" e "max" interi, null se non indicati. "pasti" solo se specificato, altrimenti []. Le frequenze giornaliere vanno in "note".
- Per ogni alimento, anche negli scambi:
  - "alimento": nome al singolare, breve e sempre uguale in tutto il file (es. "pasta", "petto di pollo").
  - "unita": g, ml, pz oppure la misura scritta nel piano (es. cucchiaio).
  - "gruppi": usa gli stessi nomi di "frequenze" (es. "pesce", "legumi", "carne rossa", "carne bianca", "uova", "formaggi", "verdura", "frutta", "cereali").
  - "allergeni": quelli contenuti di norma, scelti tra glutine, latte, uova, pesce, crostacei, molluschi, arachidi, guscio, soia, sedano, senape, sesamo, solfiti, lupini.
  - "fresco": true se va comprato fresco e dura pochi giorni, altrimenti false.
- "note": indicazioni generali del professionista (acqua, cotture, condimenti...).

FORMATO
{
  "nome": "Piano",
  "ciclico": false,
  "menu": [
    { "giorno": "lun", "pasto": "pranzo", "componente": "primo", "opzioni": [
      { "nome": "Pasta al pomodoro", "ingredienti": [
        { "alimento": "pasta", "qta": 80, "unita": "g", "gruppi": ["cereali"], "allergeni": ["glutine"], "fresco": false },
        { "alimento": "passata di pomodoro", "qta": 100, "unita": "g", "gruppi": ["verdura"], "allergeni": [], "fresco": false }
      ] }
    ] }
  ],
  "scambi": [
    { "nome": "Cereali", "pasti": [], "alimenti": [
      { "alimento": "pasta", "qta": 80, "unita": "g", "gruppi": ["cereali"], "allergeni": ["glutine"], "fresco": false },
      { "alimento": "riso", "qta": 80, "unita": "g", "gruppi": ["cereali"], "allergeni": [], "fresco": false }
    ] }
  ],
  "frequenze": [ { "gruppo": "pesce", "min": 3, "max": null, "pasti": [] } ],
  "note": [],
  "dubbi": []
}`;
