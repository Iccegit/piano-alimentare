// Quantita' indicative per i piani che non le scrivono: porzione standard per eta', corretta con il fabbisogno medio di energia.
// Non sono prescrizioni. Se il piano scrive una quantita', vale sempre quella.
import { contiene } from './testo.js';
import { appartiene } from './alimenti.js';
import { tipoDi } from './abbinamenti.js';
import { valori, grammi } from './confronto.js';
import { ENERGIA, PAL, KCAL_PER_MJ, PORZIONI, BASALE, IMC_BASSO } from './tabelle.js';

export const SESSI = { f: 'Femmina', m: 'Maschio' };
/** [nome, livello di attivita' EFSA (PAL), descrizione] */
export const ATTIVITA = { sedentaria: ['Sedentaria', 1.4, 'quasi sempre seduta'], normale: ['Normale', 1.6, 'si muove ogni giorno'], sportiva: ['Sportiva', 1.8, 'sport più volte a settimana'] };
/** Obiettivo del piano: [nome, scarto]. Lo scarto (kcal al giorno, o quota se fra -1 e 1) e' una scelta prudente dell'app, non un dato di tabella. */
export const OBIETTIVI = { forma: ['Rimettersi in forma (poco meno)', -0.05], dimagrire: ['Dimagrire', -300], mantenere: ['Mantenere il peso', 0], aumentare: ['Aumentare di peso', 300] };
/** Sotto questa quota non si scende: e' l'assunzione piu' bassa considerata dal CREA nelle sue tabelle. */
const KCAL_MINIME = 1500;
export const etaDi = (p, anno = new Date().getFullYear()) => (Number.isInteger(p?.nascita) ? anno - p.nascita : null);
export const minorenne = p => etaDi(p) != null && etaDi(p) <= 18; // si conosce solo l'anno: a 18 potrebbe non averli ancora compiuti
export const profiloCompleto = p => etaDi(p) >= 4 && Object.hasOwn(SESSI, p.sesso ?? '') && Object.hasOwn(ATTIVITA, p.attivita ?? '');

const mj = (sesso, eta, pal) => { const r = ENERGIA[sesso].find(([da, a]) => eta >= da && eta <= a)?.[2]; return r ? r[PAL.indexOf(pal)] ?? r[1] : null; };
export const conMisure = p => p?.altezza > 0 && p?.peso > 0;
/** Fabbisogno in kcal al giorno: con altezza e peso dalle equazioni di Henry, altrimenti la media EFSA per eta'. Null se manca un dato. */
export function fabbisogno(p) {
  if (!profiloCompleto(p)) return null;
  const eta = etaDi(p), pal = ATTIVITA[p.attivita][1];
  if (conMisure(p)) {
    const [, a, b, c] = BASALE[p.sesso].find(([max]) => eta <= max);
    // Come EFSA: fra 10 e 17 anni si parte da 1.6, e fino a 17 anni si aggiunge l'1% per la crescita.
    return (a * p.peso + b * p.altezza / 100 + c) * (eta >= 10 && eta <= 17 ? Math.max(1.6, pal) : pal) * (eta <= 17 ? 1.01 : 1) * KCAL_PER_MJ;
  }
  const x = mj(p.sesso, etaDi(p), ATTIVITA[p.attivita][1]);
  return x && x * KCAL_PER_MJ;
}
/** Peso gia' basso per eta' e altezza; null se non si puo' dire. */
export function pesoBasso(p) {
  if (!conMisure(p) || !profiloCompleto(p)) return null;
  const imc = p.peso / (p.altezza / 100) ** 2, eta = etaDi(p), soglia = eta > 18 ? 18.5 : IMC_BASSO[p.sesso][eta - 5];
  return soglia ? imc < soglia : null;
}
/** Perche' un obiettivo che riduce non viene applicato, o null. Ai minorenni solo "forma", e solo se il peso e' noto e non basso. */
export function riduzioneNegata(p) {
  if (!(OBIETTIVI[p?.obiettivo]?.[1] < 0)) return null;
  if (minorenne(p) && p.obiettivo !== 'forma') return 'minorenne';
  const basso = pesoBasso(p);
  return basso ? 'basso' : basso == null && minorenne(p) ? 'misure' : null;
}
/** Energia a cui puntare: fabbisogno corretto con l'obiettivo. */
export function traguardo(p) {
  const k = fabbisogno(p), x = OBIETTIVI[p?.obiettivo]?.[1] || 0;
  if (!k || riduzioneNegata(p)) return k;
  const scarto = Math.abs(x) < 1 ? k * x : x;
  if (minorenne(p)) return k + scarto; // la porzione CREA per eta' resta comunque il minimo: vedi calibra
  return scarto < 0 ? Math.max(Math.min(k, KCAL_MINIME), k + scarto) : k + scarto;
}

const nome = s => { const f = s.split(','); return i => f.some(x => contiene(i.alimento, x)); };
/** Prodotti con lo stesso nome di un alimento in tabella ma diversi: non si stimano. */
const ALTRO = nome('farina,bevanda,succo,spremuta,barretta,budino,gelato,latte di,cacao,snack,aceto,limone,lime');
/** Voce di PORZIONI dai nomi; il resto viene dal tipo di piatto (`tipoDi`). Conta l'ordine. */
const PER_NOME = [
  ['crema', nome('crema di,burro di arachidi,burro di mandorle,nutella')], ['frutta', nome('mousse')],
  ['cereali', nome('fiocchi,cornflakes,corn flakes,muesli,weetabix,soffiato,flakes,cereali da colazione')],
  ['yogurt', nome('yogurt,kefir')], ['latte', nome('latte')], ['olio', nome('olio')], ['burro', nome('burro')], ['miele', nome('miele,marmellata,confettura')], ['cioccolato', nome('cioccolato')],
  ['guscio', nome('frutta secca,noci,mandorle,nocciole,pistacchi,anacardi,pinoli,arachidi')], ['essiccata', nome('uvetta,prugne secche,albicocche secche,datteri,fichi secchi')],
  ['soia', nome('tofu,tempeh')], ['insalata', nome('insalata,lattuga,rucola,valeriana,songino,radicchio')], ['pastafresca', nome('pasta fresca,tagliatelle')], ['legumisecchi', i => nome('secchi,secche')(i) && appartiene(i, 'legumi')],
];
const PER_TIPO = { pastalegumi: 'pasta', pasta: 'pasta', riso: 'pasta', chicco: 'pasta', mais: 'pasta', gnocchi: 'gnocchi', ripiena: 'ripiena', patate: 'patate', pane: 'pane', secco: 'secco', tagliata: 'carne', bianca: 'carne', rossa: 'carne', affettati: 'affettati', pesce: 'pesce', mare: 'pesce', conserva: 'conserva', legumi: 'legumi', uova: 'uova', stagionato: 'stagionato', fresco: 'fresco', verdura: 'verdura' };
/** Fuori da pranzo e cena un secondo vale mezza porzione: il CREA ammette di frazionarle se si moltiplicano le occasioni. */
const PASTI_INTERI = new Set(['pranzo', 'cena']);

const memoVoce = new Map();
/** Riga di PORZIONI per un ingrediente, con il suo ruolo se fa da carboidrato o da secondo. */
function voceDi(ing) {
  const k = ing.alimento + '|' + (ing.gruppi || []).join('|');
  if (!memoVoce.has(k)) {
    const t = tipoDi(ing), voce = ALTRO(ing) ? null : PER_NOME.find(([, vale]) => vale(ing))?.[0] || PER_TIPO[t?.tipo] || (appartiene(ing, 'frutta') ? 'frutta' : null);
    memoVoce.set(k, { voce, ruolo: voce === 'cereali' ? 'carbo' : voce && PER_TIPO[t?.tipo] === voce && t.ruolo !== 'verdura' ? t.ruolo : null });
  }
  return memoVoce.get(k);
}
/** Colonna di PORZIONI per eta'. */
const fasciaDi = p => { const eta = etaDi(p); return eta >= 18 ? 0 : eta >= 15 ? 4 : eta >= 11 ? 3 : eta >= 7 ? 2 : 1; };
/** Quantita' indicativa di un ingrediente senza quantita' nel piano; null se non si puo' dire. `cal` viene da `calibra`. */
export function stima(ing, p, pasto, cal = STANDARD) {
  const fascia = profiloCompleto(p) ? fasciaDi(p) : cal.fascia;
  if (ing.qta != null || ing.unita || fascia == null) return null;
  const { voce, ruolo } = voceDi(ing);
  if (!voce) return null;
  const mezza = ruolo === 'proteina' && voce !== 'uova' && !PASTI_INTERI.has(pasto) ? 0.5 : 1;
  const q = PORZIONI[voce][fascia] ?? (fascia > 2 ? PORZIONI[voce][0] : null), unita = PORZIONI[voce][5] || 'g';
  if (q == null) return null;
  // Si adattano solo i carboidrati e i secondi: verdura, frutta, latte e condimenti restano alla porzione standard.
  // I cereali da colazione pesano poco e riempiono la tazza: si scostano la meta', come i secondi.
  const f = ruolo && voce !== 'uova' ? cal[voce === 'cereali' ? 'proteina' : ruolo] * mezza : 1;
  return { qta: f === 1 ? q : Math.round(q * f / 5) * 5, unita, ...(voce === 'legumi' ? { nota: 'ammollati o in scatola' } : {}) };
}
export const conStima = (ing, p, pasto, cal) => { const s = stima(ing, p, pasto, cal); return s ? { ...ing, ...s, stimata: true } : ing; };

// ---------- porzioni tarate sul totale del menu ----------
/** Misure di casa in grammi, dalla tabella 9.1 del CREA. Servono solo al conto dell'energia, non compaiono mai. */
const MISURE = [['tazza', 'latte', 250], ['vasetto', 'yogurt', 125], ['vasetto', 'kefir', 125], ['cucchiaio', 'olio', 10], ['cucchiaino', 'miele', 10], ['cucchiaino', 'marmellata', 10], ['cucchiaino', 'crema', 15], ['cucchiaino', 'burro di arachidi', 15],
  ['cucchiaio', 'fiocchi', 5.5], ['cucchiaio', 'semi', 10], ['manciata', 'frutta secca', 30], ['manciata', 'noci', 30], ['manciata', 'mandorle', 30], ['fetta', 'pane', 50], ['pz', 'fette biscottate', 8.5], ['pacchetto', 'cracker', 30],
  ['pz', 'noci', 4], ['pz', 'mandorle', 1.7], ['pz', 'nocciole', 1.7]]; // tabella 9.1: 30 g sono 7-8 noci o 15-20 mandorle o nocciole
const peso = i => grammi(i) ?? (i.qta == null ? null : (m => (m ? m[2] * (i.qtaMin ? (i.qtaMin + i.qta) / 2 : i.qta) : null))(MISURE.find(([u, n]) => u === i.unita && contiene(i.alimento, n))));
/** Alimento della tabella CREA che rappresenta gli altri dello stesso tipo, quando il loro dato manca. */
const SIMILE = { pasta: 'pasta', pastafresca: 'pasta', gnocchi: 'gnocchi', patate: 'patate', pane: 'pane', secco: 'fette biscottate', cereali: 'fiocchi di avena', carne: 'manzo magro', affettati: 'prosciutto crudo', pesce: 'orata', conserva: 'tonno', uova: 'uovo', legumi: 'ceci in scatola', legumisecchi: 'ceci secchi', soia: 'tofu',
  fresco: 'mozzarella', stagionato: 'parmigiano', verdura: 'spinaci', insalata: 'lattuga', frutta: 'mela', essiccata: 'prugne secche', guscio: 'mandorle', latte: 'latte', yogurt: 'yogurt', olio: 'olio extravergine di oliva', burro: 'burro', miele: 'marmellata', cioccolato: 'cioccolato fondente', crema: 'nocciole' };
/** Energia approssimata di un ingrediente: serve solo a tarare le porzioni, non va mostrata come valore nutrizionale. */
export function energia(i) {
  const v = valori(i.alimento) || valori(SIMILE[voceDi(i).voce] || (contiene(i.alimento, 'farina') ? 'pasta' : '')), g = peso(i);
  return v && g != null ? v[0] * g / 100 : null;
}
const STANDARD = { carbo: 1, proteina: 1 };
/** Limiti alle porzioni stimate: i secondi si scostano la meta' dei carboidrati. */
const MASSIMO = 1.6, MINIMO = 0.75;
/**
 * Quanto scostarsi dalle porzioni standard perche' il menu, in media sulla settimana, arrivi all'energia che serve.
 * Per i minorenni mai in meno. `media` e' il risultato, `ignoti` la parte di ingredienti senza un dato.
 */
export function calibra(giorni, p) {
  const meta = traguardo(p), voci = giorni.flatMap(d => (d?.[p.id]?.voci || []).filter(v => !v.scoperto));
  // Se il piano scrive la maggior parte delle quantita', quelle poche che mancano non devono compensare tutto il resto.
  const liberi = voci.filter(v => v.libero), base = voci.filter(v => PASTI_INTERI.has(v.pasto)).flatMap(v => v.ingredienti.filter(i => voceDi(i).ruolo)), libere = base.filter(i => stima(i, p, 'pranzo'));
  if (!meta || !base.length || libere.length < base.length / 2) return { ...STANDARD, media: null };
  const conto = f => {
    const cal = { carbo: f, proteina: 1 + (f - 1) / 2 }; let k = 0, ignoti = 0, n = 0;
    for (const v of voci) for (const i of v.ingredienti) { const e = energia(conStima(i, p, v.pasto, cal)); n++; if (e == null) ignoti++; else k += e; }
    // Un pasto libero non ha alimenti: vale come la media degli altri giorni, senno' le porzioni crescerebbero per compensarlo.
    for (const pasto of new Set(liberi.map(v => v.pasto))) {
      const altri = giorni.map(d => (d?.[p.id]?.voci || []).filter(v => v.pasto === pasto && !v.libero)).filter(x => x.length), quanti = liberi.filter(v => v.pasto === pasto).length;
      if (altri.length) k += quanti * altri.flat().flatMap(v => v.ingredienti.map(i => energia(conStima(i, p, pasto, cal)) || 0)).reduce((a, b) => a + b, 0) / altri.length;
    }
    return { ...cal, media: k / giorni.length, ignoti: ignoti / n };
  };
  let giu = minorenne(p) ? 1 : MINIMO, su = MASSIMO;
  for (let n = 0; n < 12; n++) { const m = (giu + su) / 2; if (conto(m).media < meta) giu = m; else su = m; }
  return conto(Math.round(su * 20) / 20);
}
/** Quello che serve agli altri della casa per cucinare e fare la spesa, senza eta', peso e obiettivo. */
export const porzioniDi = (giorni, p) => { if (!profiloCompleto(p)) return null; const { carbo, proteina } = calibra(giorni, p); return { fascia: fasciaDi(p), carbo, proteina }; };
/** Taratura per una persona: di chi non mostra le proprie misure si usa quella salvata nel menu. */
export const taraturaDi = (menu, p) => (p.riservato ? menu.porzioni?.[p.id] : calibra(menu.giorni, p));
