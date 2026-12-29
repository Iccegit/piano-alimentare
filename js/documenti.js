// Dallo stato dell'app ai documenti di una casa su Firestore e ritorno. Solo calcoli: niente rete, si prova con node.
import { vuoto, normalizza, profilo } from './stato.js';

const mappa = x => !!x && typeof x === 'object' && !Array.isArray(x);
const vuota = x => mappa(x) && !Object.keys(x).length;
const scegli = (o, campi) => Object.fromEntries(campi.filter(k => o[k] != null).map(k => [k, o[k]]));
const FISICO = ['sesso', 'nascita', 'attivita', 'altezza', 'peso'];

/** { percorso: dati }, con i percorsi relativi alla casa. Peso e obiettivo stanno a parte: li protegge una regola diversa. */
export function inDocumenti(stato) {
  const d = {};
  for (const p of stato.persone) {
    const dati = profilo(p);
    d['persone/' + p.id] = { ...scegli(p, ['nome', 'allergeni', 'altreAllergie', 'piace', 'nonPiace', 'pianoPerGiorno']), ...(p.condiviso ? { condiviso: true } : {}) };
    d[`persone/${p.id}/privato/fisico`] = scegli(dati, FISICO);
    d[`persone/${p.id}/privato/obiettivo`] = scegli(dati, ['obiettivo']);
  }
  for (const { id, ...x } of stato.piani) d['piani/' + id] = x;
  for (const { id, ...x } of stato.eventi) d['eventi/' + id] = x;
  for (const [s, { giorni, porzioni, ...resto }] of Object.entries(stato.menu)) {
    const ids = [...new Set(giorni.flatMap(g => Object.keys(g || {})))];
    // Un campo per giorno: due persone che cambiano piatti diversi non si cancellano a vicenda.
    d['menu/' + s] = { ...resto, persone: Object.fromEntries(ids.map(id => [id, { giorni: Object.fromEntries(giorni.map((g, i) => [i, g?.[id] ?? null])), ...(porzioni?.[id] ? { porzioni: porzioni[id] } : {}) }])) };
  }
  for (const [s, spuntati] of Object.entries(stato.spuntati)) d['spesa/' + s] = { spuntati };
  d['spesa/casa'] = { posti: stato.posti, scorte: stato.scorte, giorniFreschi: stato.giorniFreschi, extra: Object.fromEntries(stato.extra.map(({ id, ...x }) => [id, x])) };
  return JSON.parse(JSON.stringify(d)); // toglie gli undefined, che Firestore rifiuta
}

/** Stato dell'app dai documenti letti. `visibile(id)`: se di quella persona si possono leggere piano e misure. */
export function daDocumenti(doc, visibile = () => true) {
  const s = vuoto(), voci = Object.entries(doc).map(([via, x]) => [via.split('/'), x]).sort((a, b) => (a[0].join('/') < b[0].join('/') ? -1 : 1));
  const di = c => voci.filter(([v]) => v[0] === c && v.length === 2).map(([v, x]) => [v[1], x]);
  s.persone = di('persone').map(([id, x]) => ({ ...x, id, ...doc[`persone/${id}/privato/fisico`], ...doc[`persone/${id}/privato/obiettivo`] }));
  s.piani = di('piani').map(([id, x]) => ({ ...x, id }));
  s.eventi = di('eventi').map(([id, x]) => ({ ...x, id }));
  for (const [sett, { persone = {}, ...resto }] of di('menu')) {
    const porzioni = Object.fromEntries(Object.entries(persone).filter(([, x]) => x.porzioni).map(([id, x]) => [id, x.porzioni]));
    s.menu[sett] = { ...resto, giorni: Array.from({ length: 7 }, (_, g) => Object.fromEntries(Object.entries(persone).map(([id, x]) => [id, x.giorni?.[g] ?? null]))), ...(vuota(porzioni) ? {} : { porzioni }) };
  }
  for (const [id, x] of di('spesa')) if (id !== 'casa') s.spuntati[id] = x.spuntati || {};
  const casa = doc['spesa/casa'] || {};
  Object.assign(s, scegli(casa, ['posti', 'scorte', 'giorniFreschi']), { extra: Object.entries(casa.extra || {}).sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, x]) => ({ ...x, id })) });
  const n = normalizza(s);
  for (const p of n.persone) if (!visibile(p.id)) p.riservato = true;
  return n;
}

/** Blocchi da scrivere interi: un giorno di menu e' coerente solo tutto insieme, cosi' l'impronta e la quantita' gia' presa. */
const intero = via => via.length >= 4 || via[0] === 'firma' || (via[0] === 'spuntati' && via.length === 2);
/** Campi cambiati: le mappe si confrontano voce per voce, gli elenchi interi. `undefined` = da togliere. */
function campi(prima, dopo, dove = []) {
  const out = [];
  for (const k of new Set([...Object.keys(prima), ...Object.keys(dopo)])) {
    const a = prima[k], b = dopo[k], via = [...dove, k];
    if (mappa(a) && mappa(b) && !intero(via)) out.push(...campi(a, b, via));
    else if (a === undefined && vuota(b)) continue;
    else if (JSON.stringify(ordina(a)) !== JSON.stringify(ordina(b))) out.push([via, b]);
  }
  return out;
}
const ordina = x => (Array.isArray(x) ? x.map(ordina) : mappa(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, ordina(x[k])])) : x);
const senzaVuoti = o => Object.fromEntries(Object.entries(o).filter(([, v]) => !vuota(v)));

/** Che cosa scrivere per passare da `prima` (cio' che c'e' in rete) a `dopo`. Solo le differenze: il resto puo' averlo cambiato un altro telefono. */
export function differenze(prima, dopo) {
  const ops = [];
  for (const [via, x] of Object.entries(dopo)) {
    if (prima[via]) { const c = campi(prima[via], x); if (c.length) ops.push({ via, campi: c }); }
    else { const dati = senzaVuoti(x); if (Object.keys(dati).length) ops.push({ via, crea: dati }); }
  }
  for (const via of Object.keys(prima)) if (!dopo[via]) {
    if (via.startsWith('spesa/')) { const c = campi(prima[via], { spuntati: {} }); if (c.length) ops.push({ via, campi: c }); } // le liste si svuotano, non si cancellano
    else ops.push({ via, togli: true });
  }
  return ops;
}

/** Applica le stesse scritture a una copia dei documenti. */
export function applica(doc, ops) {
  const out = { ...doc };
  for (const { via, crea, campi: c, togli } of ops) {
    if (togli) delete out[via];
    else if (crea) out[via] = structuredClone(crea);
    else {
      const x = out[via] = structuredClone(out[via] || {});
      for (const [passi, v] of c) {
        let o = x; for (const k of passi.slice(0, -1)) o = mappa(o[k]) ? o[k] : (o[k] = {});
        if (v === undefined) delete o[passi.at(-1)]; else o[passi.at(-1)] = structuredClone(v);
      }
    }
  }
  return out;
}
