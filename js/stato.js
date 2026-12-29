// Dati dell'app: forma, controllo e salvataggio sul dispositivo. La casa condivisa sta in documenti.js e nuvola.js.
import { validaPiano } from './formato.js';
import { ALLERGENI, POSTI, codiceAllergene } from './alimenti.js';
import { separa } from './gusti.js';
import { SESSI, ATTIVITA, OBIETTIVI } from './fabbisogno.js';
const CHIAVE = 'piano-alimentare';
export const nuovoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const vuoto = () => ({ v: 1, persone: [], piani: [], eventi: [], menu: {}, spuntati: {}, extra: [], posti: {}, scorte: {}, giorniFreschi: [0, 3, 6] });

const ogg = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const arr = x => (Array.isArray(x) ? x : []);
const testi = x => arr(x).filter(s => typeof s === 'string');

/** Ordini da McDonald's: { "idPersona|pasto": { idProdotto: numero } } */
function ordini(x) {
  const o = {};
  for (const [k, v] of Object.entries(ogg(x))) { const r = Object.entries(ogg(v)).filter(([, n]) => Number.isInteger(n) && n > 0 && n < 100); if (r.length) o[k] = Object.fromEntries(r); }
  return Object.keys(o).length ? { ordini: o } : {};
}

/** Dati facoltativi per stimare le quantita': presenti solo se validi. */
export const profilo = p => ({ ...(Object.hasOwn(SESSI, p.sesso) ? { sesso: p.sesso } : {}), ...(Number.isInteger(p.nascita) && p.nascita > 1900 && p.nascita < 2200 ? { nascita: p.nascita } : {}), ...(Object.hasOwn(ATTIVITA, p.attivita) ? { attivita: p.attivita } : {}), ...(Object.hasOwn(OBIETTIVI, p.obiettivo) ? { obiettivo: p.obiettivo } : {}),
  ...(p.altezza >= 80 && p.altezza <= 230 ? { altezza: Number(p.altezza) } : {}), ...(p.peso >= 10 && p.peso <= 300 ? { peso: Number(p.peso) } : {}) });

/** Controlla e ripulisce dati salvati o di un backup; lancia un errore se non sono utilizzabili. */
export function normalizza(d) {
  if (ogg(d).v !== 1 || !Array.isArray(d.persone) || !Array.isArray(d.piani)) throw new Error('Il file non è un backup di questa app');
  const s = vuoto();
  s.persone = d.persone.filter(p => p && typeof p.id === 'string').map(p => ({ id: p.id, nome: String(p.nome || 'Senza nome'), allergeni: testi(p.allergeni).filter(a => Object.hasOwn(ALLERGENI, a)), altreAllergie: separa(testi(p.altreAllergie)).filter(a => !testi(p.allergeni).includes(codiceAllergene(a))), piace: separa(testi(p.piace)), nonPiace: separa(testi(p.nonPiace)), pianoPerGiorno: Array.from({ length: 7 }, (_, i) => (typeof p.pianoPerGiorno?.[i] === 'string' ? p.pianoPerGiorno[i] : null)), ...profilo(p), ...(p.condiviso === true ? { condiviso: true } : {}) }));
  const ids = new Set(s.persone.map(p => p.id));
  for (const p of d.piani) {
    const { piano, errori } = validaPiano({ ...p, menu: arr(p?.menu).map(m => ({ ...m, giorno: typeof m?.giorno === 'number' ? ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'][m.giorno] : null })) });
    if (errori.length) throw new Error('Un piano nel file è danneggiato: ' + errori[0]);
    if (typeof p.id === 'string' && ids.has(p.personaId)) s.piani.push({ ...piano, id: p.id, personaId: p.personaId, spostabile: p.spostabile !== false, ...(p.base === true ? { base: true } : {}) });
  }
  s.eventi = arr(d.eventi).filter(e => e && /^\d{4}-\d\d-\d\d$/.test(e.data)).map(e => ({ id: String(e.id), nome: String(e.nome || 'Evento'), data: e.data, tipo: e.tipo === 'fuori' || e.tipo === 'ospiti' ? e.tipo : 'nota', pasti: testi(e.pasti), persone: testi(e.persone), ospiti: Math.max(0, Math.floor(Number(e.ospiti)) || 0), comprare: testi(e.comprare), ...(e.rapido === true && e.tipo === 'fuori' ? { rapido: true } : {}), ...(ordini(e.ordini)) }));
  for (const [k, m] of Object.entries(ogg(d.menu))) if (/^\d{4}-\d\d-\d\d$/.test(k) && arr(m?.giorni).length === 7) s.menu[k] = m;
  s.spuntati = ogg(d.spuntati); 
  // Fino alla prima versione c'era solo la scelta fresco si'/no.
  for (const [k, v] of Object.entries(ogg(d.freschi))) s.posti[k] = v ? 'freschi' : 'settimana';
  for (const [k, v] of Object.entries(ogg(d.posti))) if (Object.hasOwn(POSTI, v)) s.posti[k] = v;
  for (const [k, v] of Object.entries(ogg(d.scorte))) if (v === true) s.scorte[k] = true;
  s.extra = arr(d.extra).filter(x => x && typeof x.nome === 'string').map(x => ({ id: String(x.id), nome: x.nome, fatto: x.fatto === true }));
  if (Array.isArray(d.giorniFreschi)) s.giorniFreschi = d.giorniFreschi.filter(g => Number.isInteger(g) && g >= 0 && g < 7);
  return s;
}
export function carica() {
  const t = localStorage.getItem(CHIAVE);
  if (!t) return { stato: vuoto() };
  try { return { stato: normalizza(JSON.parse(t)) }; }
  catch (e) { localStorage.setItem(CHIAVE + '-danneggiato', t); return { stato: vuoto(), errore: 'I dati salvati non erano leggibili: ne ho tenuto una copia e sono ripartito da zero.' }; }
}
export const salva = s => localStorage.setItem(CHIAVE, JSON.stringify(s));
export const eChiave = k => k === CHIAVE;
