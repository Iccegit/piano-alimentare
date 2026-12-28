// Liste della spesa: una settimanale e una per ogni spesa dei freschi.
import { chiave } from './testo.js';
import { repartoDi, frescoDi, REPARTI } from './alimenti.js';
import { eventiDi, saltato, aggiungiGiorni } from './motore.js';
import { PASTI } from './formato.js';

const num = n => String(Math.round(n * 100) / 100).replace('.', ',');
export function formatta(q, u) {
  if (q == null) return 'q.b.';
  if (u === 'g' && q >= 1000) return num(q / 1000) + ' kg';
  if (u === 'ml' && q >= 1000) return num(q / 1000) + ' l';
  return `${num(q)} ${u}`.trim();
}
export const quantita = voce => Object.entries(voce.q).map(([u, q]) => formatta(q, u)).join(' + ') || 'q.b.';

/** Periodi delle spese dei freschi: ognuna copre fino al giorno prima della successiva. */
export function periodi(giorniFreschi) {
  const inizi = [...new Set([0, ...giorniFreschi])].filter(g => g >= 0 && g < 7).sort((a, b) => a - b);
  return inizi.map((dal, i) => ({ dal, al: (inizi[i + 1] ?? 7) - 1 }));
}

export function calcolaSpesa(stato, settimana, menu) {
  const per = periodi(stato.giorniFreschi);
  const liste = [{ id: 'settimana', dal: 0, al: 6, fresca: false, m: new Map() }, ...per.map(p => ({ id: 'freschi' + p.dal, ...p, fresca: true, m: new Map() }))];
  const metti = (g, ing, volte) => {
    const lista = frescoDi(ing, stato.freschi) ? liste.slice(1).find(x => g >= x.dal && g <= x.al) : liste[0];
    const k = chiave(ing.alimento), v = lista.m.get(k) || { k, nome: ing.alimento, reparto: repartoDi(ing), q: {} };
    if (ing.qta != null) v.q[ing.unita] = (v.q[ing.unita] || 0) + ing.qta * volte;
    lista.m.set(k, v);
  };
  for (let g = 0; g < 7; g++) for (const pasto of PASTI) {
    const contati = new Set();
    for (const p of stato.persone) {
      if (saltato(stato, settimana, g, pasto, p.id)) continue;
      const voci = (menu?.giorni[g]?.[p.id]?.voci || []).filter(v => v.pasto === pasto && !v.scoperto);
      if (!voci.length) continue;
      let porzioni = 1; // gli ospiti mangiano la porzione della prima persona presente
      for (const e of eventiDi(stato, settimana, g, pasto, p.id)) if (e.tipo === 'ospiti' && !contati.has(e.id)) { contati.add(e.id); porzioni += e.ospiti; }
      for (const v of voci) for (const i of v.ingredienti) metti(g, i, porzioni);
    }
  }
  const fine = aggiungiGiorni(settimana, 6);
  for (const e of stato.eventi) if (e.data >= settimana && e.data <= fine) for (const [i, nome] of e.comprare.entries())
    liste[0].m.set(`evento ${e.id} ${i}`, { k: `evento ${e.id} ${i}`, nome: `${nome} (${e.nome})`, reparto: 'Altro', q: {}, evento: true });
  return liste.map(({ m, ...l }) => ({ ...l, voci: [...m.values()].sort((a, b) => REPARTI.indexOf(a.reparto) - REPARTI.indexOf(b.reparto) || a.nome.localeCompare(b.nome, 'it')) }));
}

/** La spunta vale finche' la quantita' richiesta non supera quella gia' presa. */
export const presa = (voce, segno) => !!segno && Object.entries(voce.q).every(([u, q]) => (Object.hasOwn(segno, u) ? segno[u] : 0) >= q - 1e-6);
