// Liste della spesa: una settimanale e una per ogni spesa dei freschi.
import { chiave, contiene } from './testo.js';
import { repartoDi, postoDi, REPARTI } from './alimenti.js';
import { eventiDi, saltato, aggiungiGiorni } from './motore.js';
import { conStima, taraturaDi } from './fabbisogno.js';
import { comune } from './abbinamenti.js';
import { DA_DEFINIRE } from './sostituti.js';
import { PASTI } from './formato.js';

const num = n => String(Math.round(n * 100) / 100).replace('.', ',');
const PLURALI = { tazza: 'tazze', tazzina: 'tazzine', cucchiaio: 'cucchiai', cucchiaino: 'cucchiaini', bicchiere: 'bicchieri', fetta: 'fette', fettina: 'fettine', vasetto: 'vasetti', manciata: 'manciate', 'cucchiaino raso': 'cucchiaini rasi', 'cucchiaio raso': 'cucchiai rasi', scatoletta: 'scatolette', confezione: 'confezioni', porzione: 'porzioni', quadratino: 'quadratini', foglia: 'foglie' };
export function formatta(q, u) {
  if (q == null) return u === DA_DEFINIRE ? 'quantità da definire' : 'q.b.';
  if (u === 'g' && q >= 1000) return num(q / 1000) + ' kg';
  if (u === 'ml' && q >= 1000) return num(q / 1000) + ' l';
  return `${num(q)} ${q > 1 && Object.hasOwn(PLURALI, u) ? PLURALI[u] : u}`.trim();
}
/** Quantita' di un ingrediente nel menu. Se il piano non la indica resta vuota: non e' un "q.b." dell'app. */
export const quanto = i => (i.stimata ? 'circa ' : '') + (i.qta == null ? (i.unita === DA_DEFINIRE ? formatta(null, i.unita) : '') : (i.qtaMin ? num(i.qtaMin) + '-' : '') + (i.qtaMin ? formatta(i.qta, i.unita).replace(/^\S+ k?[gl]$/, `${num(i.qta)} ${i.unita}`) : formatta(i.qta, i.unita))) + (i.nota ? ` (${i.nota})` : '');
const SETTIMANE_MESE = 30 / 7;
const su = (q, passo) => Math.ceil(q / passo - 1e-9) * passo;
/** Quantita' da comprare. "circa" se almeno una parte e' una stima dell'app. */
export const quantita = (voce, scorta = false) => { const t = comprare(voce, scorta); return voce.stimata && /\d/.test(t) && !/^(almeno|poco|\d+ confezion)/.test(t) ? `circa ${t}${voce.nota ? ` (${voce.nota})` : ''}` : t; };
/** Arrotondata per eccesso, niente grammi o mezzi pezzi impossibili da trovare. */
function comprare(voce, scorta) {
  const parti = Object.entries(voce.q).map(([u, q]) => {
    const pesa = u === 'g' || u === 'ml';
    if (scorta) {
      const m = q * SETTIMANE_MESE;
      return u === 'pz' ? formatta(su(m, 1), u) : !pesa || m < 100 ? '1 confezione' : formatta(su(m, m < 1000 ? 50 : 100), u);
    }
    if (u === 'pz') return formatta(su(q, 1), u);
    return !pesa ? (q === 1 && u === 'porzioni' ? '1 porzione' : formatta(q, u)) : q < 20 ? `poco (${formatta(q, u)})` : formatta(su(q, 10), u);
  });
  const pesi = parti.filter(x => x !== '1 confezione'); // una parte del piano senza peso e una con: il peso e' il minimo
  if (scorta && pesi.length && pesi.length < parti.length) return `almeno ${pesi.join(' + ')}`;
  return [...new Set(parti)].join(' + ') || (scorta ? '1 confezione' : voce.daDefinire ? 'da definire' : 'q.b.');
}
/** Nomi diversi dello stesso prodotto vanno su una riga sola. */
const prodotto = nome => (contiene(nome, 'olio') && (chiave(nome) === chiave('olio') || ['evo', 'extravergine', 'oliva'].some(x => contiene(nome, x))) ? 'olio extravergine' : nome);

/** Periodi delle spese dei freschi: ognuna copre fino al giorno prima della successiva. */
export function periodi(giorniFreschi) {
  const inizi = [...new Set([0, ...giorniFreschi])].filter(g => g >= 0 && g < 7).sort((a, b) => a - b);
  return inizi.map((dal, i) => ({ dal, al: (inizi[i + 1] ?? 7) - 1 }));
}

export function calcolaSpesa(stato, settimana, menu) {
  const per = periodi(stato.giorniFreschi);
  const liste = [{ id: 'settimana', dal: 0, al: 6, tipo: 'settimana', m: new Map() }, { id: 'scorta', dal: 0, al: 6, tipo: 'scorta', m: new Map() }, ...per.map(p => ({ id: 'freschi' + p.dal, ...p, tipo: 'freschi', m: new Map() }))];
  const metti = (g, ing, volte) => {
    const nome = prodotto(ing.alimento), k = chiave(nome), posto = postoDi({ ...ing, alimento: nome }, stato.posti);
    const lista = liste.find(x => x.tipo === posto && g >= x.dal && g <= x.al), v = lista.m.get(k) || { k, nome, reparto: repartoDi(ing), q: {} };
    if (ing.qta != null) v.q[ing.unita] = (v.q[ing.unita] || 0) + ing.qta * volte;
    else if (ing.unita === DA_DEFINIRE) v.daDefinire = true;
    else v.q.porzioni = (v.q.porzioni || 0) + volte; // il piano non dice quanto: si contano le porzioni
    if (ing.stimata) v.stimata = true;
    if (ing.nota) v.nota = ing.nota;
    lista.m.set(k, v);
  };
  const cal = Object.fromEntries(stato.persone.map(p => [p.id, menu ? taraturaDi(menu, p) : undefined]));
  for (let g = 0; g < 7; g++) for (const pasto of PASTI) {
    const contati = new Set();
    for (const p of stato.persone) {
      if (saltato(stato, settimana, g, pasto, p.id)) continue;
      const voci = (menu?.giorni[g]?.[p.id]?.voci || []).filter(v => v.pasto === pasto && !v.scoperto);
      if (!voci.length) continue;
      let porzioni = 1; // gli ospiti mangiano la porzione della prima persona presente
      for (const e of eventiDi(stato, settimana, g, pasto, p.id)) if (e.tipo === 'ospiti' && !contati.has(e.id)) { contati.add(e.id); porzioni += e.ospiti; }
      for (const v of voci) for (const i of v.ingredienti) metti(g, conStima(i, p, pasto, cal[p.id]), porzioni);
    }
  }
  const fine = aggiungiGiorni(settimana, 6);
  for (const e of stato.eventi) if (e.data >= settimana && e.data <= fine) for (const [i, nome] of e.comprare.entries())
    liste[0].m.set(`evento ${e.id} ${i}`, { k: `evento ${e.id} ${i}`, nome: `${nome} (${e.nome})`, reparto: 'Altro', q: {}, evento: true });
  return liste.map(({ m, ...l }) => ({ ...l, voci: [...m.values()].map(v => (v.evento ? v : { ...v, nome: comune(v.nome, l.tipo !== 'scorta' && Object.keys(v.q).join() === 'pz' && v.q.pz <= 1) })).sort((a, b) => REPARTI.indexOf(a.reparto) - REPARTI.indexOf(b.reparto) || a.nome.localeCompare(b.nome, 'it')) }));
}

/** La spunta vale finche' la quantita' richiesta non supera quella gia' presa. */
export const presa = (voce, segno) => !!segno && Object.entries(voce.q).every(([u, q]) => (Object.hasOwn(segno, u) ? segno[u] : 0) >= q - 1e-6);
