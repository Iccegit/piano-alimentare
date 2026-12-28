// Proposta di menu settimanale. Non inventa: sceglie solo fra opzioni e scambi scritti nei piani.
import { chiave, contiene } from './testo.js';
import { divieti, ingredienteVietato, nomeVietato, appartiene, cucinabile } from './alimenti.js';
import { proposte, DA_DEFINIRE } from './sostituti.js';
import { differenza } from './confronto.js';
import { GIORNI, PASTI, NOMI_PASTI } from './formato.js';

const PESI = { frequenza: 100, sgradito: 150, gradito: -3, scambio: 2, versione: 8, proposta: 14, altroGiorno: 12, senza: 30, insieme: -8, simile: -4, spostato: 1, ripetuto: 3, ripetutoMinore: 0.5, cucinaUnaVolta: -2 };
const MAX_VARIANTI = 80;
const PRINCIPALI = new Set(['pranzo', 'cena']);

// ---------- date ed eventi ----------
export function aggiungiGiorni(iso, n) {
  const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
}
export function lunediDi(iso) { return aggiungiGiorni(iso, -((new Date(iso + 'T00:00:00Z').getUTCDay() + 6) % 7)); }

export function eventiDi(stato, settimana, g, pasto, personaId) {
  const data = aggiungiGiorni(settimana, g);
  return stato.eventi.filter(e => e.data === data && e.pasti.includes(pasto) && (!e.persone.length || e.persone.includes(personaId)));
}
export const saltato = (stato, settimana, g, pasto, personaId) => eventiDi(stato, settimana, g, pasto, personaId).some(e => e.tipo === 'fuori');

// ---------- piani di una persona ----------
export const pianiDi = (stato, persona) => stato.piani.filter(p => p.personaId === persona.id);
/** Piani in uso: assegnati ad almeno un giorno, oppure fatti di sole regole (frequenze, scambi). */
const inUso = (stato, persona) => pianiDi(stato, persona).filter(p => !p.menu.length || persona.pianoPerGiorno.includes(p.id));
const scambiPer = (stato, persona, piano) => [...piano.scambi, ...inUso(stato, persona).filter(p => !p.menu.length && p.id !== piano.id).flatMap(p => p.scambi)];

/** Unisce le frequenze dei piani in uso, tenendo il vincolo piu' stretto. */
export function frequenzeDi(stato, persona) {
  const m = new Map(), contrasti = [];
  for (const p of inUso(stato, persona)) for (const f of p.frequenze) {
    const k = chiave(f.gruppo) + '|' + [...f.pasti].sort().join(','), v = m.get(k);
    if (!v) { m.set(k, { ...f }); continue; }
    if (f.min != null) v.min = Math.max(v.min ?? 0, f.min);
    if (f.max != null) v.max = Math.min(v.max ?? Infinity, f.max);
    if (v.min != null && v.max != null && v.min > v.max) { contrasti.push(f.gruppo); v.min = v.max; }
  }
  return { frequenze: [...m.values()], contrasti: [...new Set(contrasti)] };
}

// ---------- varianti ammesse di un'opzione ----------
const arrotonda = (q, u) => ((u === 'g' || u === 'ml') && q >= 10 ? Math.round(q) : Math.round(q * 10) / 10);

function candidati(ing, scambi, pasto, vietati, persona, altri) {
  const motivo = ingredienteVietato(ing, vietati);
  const out = motivo ? [] : [{ ing, da: null }];
  for (const t of scambi) {
    if (t.pasti.length && !t.pasti.includes(pasto)) continue;
    const base = t.alimenti.find(a => chiave(a.alimento) === chiave(ing.alimento) && (ing.qta == null || a.qta == null || a.unita === ing.unita));
    if (!base) continue;
    for (const a of t.alimenti) {
      if (chiave(a.alimento) === chiave(ing.alimento) || ingredienteVietato(a, vietati)) continue;
      if (out.some(c => chiave(c.ing.alimento) === chiave(a.alimento))) continue;
      if (ing.qta == null || base.qta == null || a.qta == null) {
        // Il piano ammette lo scambio ma non dice quanto: la quantita' non si inventa.
        const { qtaMin, ...resto } = a, persa = ing.qta != null;
        out.push({ ing: { ...resto, qta: null, unita: persa ? DA_DEFINIRE : '' }, da: ing.alimento, obbligato: !!motivo, ...(persa ? { costo: PESI.proposta } : {}) });
        continue;
      }
      out.push({ ing: { ...a, qta: arrotonda(a.qta * ing.qta / base.qta, a.unita), ...(a.qtaMin ? { qtaMin: arrotonda(a.qtaMin * ing.qta / base.qta, a.unita) } : {}) }, da: ing.alimento, obbligato: !!motivo });
    }
  }
  // Escluso o non gradito: si aggiungono proposte fuori dal piano, sempre segnalate.
  const sgradito = !motivo && gusto(ing, persona) >= PESI.sgradito - 5;
  if (motivo || sgradito) {
    for (const p of proposte(ing, vietati)) {
      if (gusto(p.ing, persona) > 0 || out.some(c => chiave(c.ing.alimento) === chiave(p.ing.alimento))) continue;
      out.push({ ing: p.ing, da: ing.alimento, proposta: true, costo: p.rango ? PESI.proposta + p.rango : PESI.versione });
    }
    if (altri) out.push({ ing: null, da: ing.alimento, proposta: true, costo: PESI.senza });
  }
  return { out, motivo };
}

/** Tutte le scelte ammesse per un componente di un pasto, dalla meno costosa. */
export function variantiDi(opzioni, scambi, persona, pasto) {
  const vietati = divieti(persona), tutte = [], motivi = new Set();
  for (const o of opzioni) {
    const nv = nomeVietato(o, vietati);
    if (nv) { motivi.add(nv); continue; }
    let fascio = [{ ingredienti: [], scambi: [], costo: 0 }];
    for (const ing of o.ingredienti) {
      const { out, motivo } = candidati(ing, scambi, pasto, vietati, persona, o.ingredienti.length > 1);
      if (motivo && !out.length) motivi.add(motivo);
      fascio = fascio.flatMap(v => out.map(c => ({
        ingredienti: c.ing ? [...v.ingredienti, c.ing] : v.ingredienti,
        scambi: c.da ? [...v.scambi, { da: c.da, a: c.ing?.alimento ?? null, ...(c.proposta ? { proposta: true } : {}) }] : v.scambi,
        costo: v.costo + (c.costo || 0) + (c.da && !c.obbligato && !c.proposta ? PESI.scambio : 0) + (c.ing ? gusto(c.ing, persona) : 0),
      }))).filter(v => v.ingredienti.length || v.scambi.length < o.ingredienti.length).sort((a, b) => a.costo - b.costo).slice(0, MAX_VARIANTI);
    }
    for (const v of fascio) {
      if (!v.ingredienti.length) continue;
      // I gusti sul nome del piatto valgono solo se il piatto e' rimasto quello originale.
      const extra = v.scambi.length ? 0 : (persona.nonPiace || []).some(x => contiene(o.nome, x) && !v.ingredienti.some(i => piaciuto(i, x))) ? PESI.sgradito : 0;
      tutte.push({ nome: o.nome, ...v, originale: o.ingredienti, costo: v.costo + extra });
    }
  }
  // Lo stesso alimento puo' stare sia fra le opzioni sia in una tabella di scambio: resta la scelta piu' vicina al piano.
  const viste = new Set(), chiaveDi = v => v.ingredienti.map(i => `${chiave(i.alimento)}|${i.qta}|${i.unita}`).sort().join('+');
  return { varianti: tutte.sort((a, b) => a.costo - b.costo).filter(v => !viste.has(chiaveDi(v)) && viste.add(chiaveDi(v))).slice(0, MAX_VARIANTI * 2), motivi: [...motivi] };
}
/** Varianti di una voce del piano. Se nessuna va bene cosi' com'e', aggiunge lo stesso pasto delle altre giornate. */
export function scelteVoce(piano, voce, scambi, persona) {
  const r = variantiDi(voce.opzioni, scambi, persona, voce.pasto);
  const base = voce.opzioni[0].ingredienti;
  const pulita = v => v.scambi.every(s => !s.proposta) && v.costo < PESI.sgradito - 5;
  if (r.varianti.some(pulita)) return r;
  const altre = piano.menu.filter(m => m !== voce && m.pasto === voce.pasto && m.componente === voce.componente).flatMap(m => m.opzioni);
  const extra = variantiDi(altre, scambi, persona, voce.pasto).varianti.filter(pulita).map(v => ({ ...v, altroGiorno: true, originale: base, costo: v.costo + PESI.altroGiorno }));
  return { ...r, varianti: [...r.varianti, ...extra].sort((a, b) => a.costo - b.costo) };
}
const piaciuto = (ing, parola) => chiave(parola) !== '' && appartiene(ing, parola);
function gusto(ing, p) {
  return ((p.nonPiace || []).some(x => piaciuto(ing, x)) ? PESI.sgradito : 0) + ((p.piace || []).some(x => piaciuto(ing, x)) ? PESI.gradito : 0);
}

// ---------- giornate ----------
/** Componenti di una giornata: quelle del giorno-modello, completate dalle voci valide per tutti i giorni. */
export function vociGiornata(piano, modello) {
  const delGiorno = modello == null ? [] : piano.menu.filter(m => m.giorno === modello);
  const sempre = piano.menu.filter(m => m.giorno == null && !delGiorno.some(x => x.pasto === m.pasto && x.componente === m.componente));
  return [...delGiorno, ...sempre].sort((a, b) => PASTI.indexOf(a.pasto) - PASTI.indexOf(b.pasto));
}

/** Giorno-modello iniziale per ogni giorno coperto dal piano, piu' i modelli rimasti fuori. */
function assegnaModelli(piano, giorni) {
  const modelli = [...new Set(piano.menu.map(m => m.giorno).filter(g => g != null))].sort((a, b) => a - b);
  const mappa = new Map(), liberi = new Set(modelli);
  if (piano.ciclico && modelli.length) { giorni.forEach((g, i) => mappa.set(g, modelli[i % modelli.length])); return { mappa, riserva: modelli.slice(giorni.length) }; }
  for (const g of giorni) if (liberi.delete(g)) mappa.set(g, g);
  if (piano.spostabile) for (const g of giorni) if (!mappa.has(g) && liberi.size) { const m = [...liberi][0]; liberi.delete(m); mappa.set(g, m); }
  return { mappa, riserva: piano.spostabile ? [...liberi] : [] };
}

function generatore(seme) { // mulberry32: stessa proposta a parita' di seme
  let a = seme >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- ricerca ----------
export function generaMenu(stato, settimana, seme = 1) {
  const casuale = generatore(seme), numeri = new Map();
  const num = k => { if (!numeri.has(k)) numeri.set(k, numeri.size); return numeri.get(k); };
  const persone = stato.persone.map(persona => {
    const { frequenze } = frequenzeDi(stato, persona);
    const memo = new Map();
    const istanza = (piano, modello) => {
      const scambi = scambiPer(stato, persona, piano);
      return { piano, modello, voci: vociGiornata(piano, modello).map(v => {
        if (!memo.has(v)) {
          const r = scelteVoce(piano, v, scambi, persona);
          for (const x of r.varianti) {
            x.id = num('v' + x.ingredienti.map(i => chiave(i.alimento)).sort().join('+'));
            x.insieme = [...new Set(x.ingredienti.map(i => num('a' + chiave(i.alimento))))];
            x.cotti = x.ingredienti.filter(i => cucinabile(i.alimento)).map(i => num('a' + chiave(i.alimento)));
            x.gruppi = frequenze.map(f => (!f.pasti.length || f.pasti.includes(v.pasto)) && x.ingredienti.some(i => appartiene(i, f.gruppo)));
          }
          memo.set(v, r);
        }
        const r = memo.get(v);
        return { pasto: v.pasto, componente: v.componente, ...r, scelta: 0 };
      }) };
    };
    const giorni = Array(7).fill(null), gruppi = [];
    for (const piano of pianiDi(stato, persona).filter(p => p.menu.length)) {
      const suoi = GIORNI.map((_, g) => g).filter(g => persona.pianoPerGiorno[g] === piano.id);
      if (!suoi.length) continue;
      const { mappa, riserva } = assegnaModelli(piano, suoi);
      for (const g of suoi) giorni[g] = istanza(piano, mappa.get(g) ?? null);
      if (piano.spostabile && mappa.size) gruppi.push({ posti: [...mappa.keys()], riserva: riserva.map(m => istanza(piano, m)) });
    }
    const salta = GIORNI.map((_, g) => new Set(PASTI.filter(p => saltato(stato, settimana, g, p, persona.id))));
    return { persona, frequenze, giorni, gruppi, salta };
  });

  const somiglianze = new Map();
  const somiglianza = (a, b) => {
    if (a.id === b.id) return PESI.insieme;
    const k = a.id < b.id ? a.id + ':' + b.id : b.id + ':' + a.id;
    if (!somiglianze.has(k)) { const c = a.insieme.filter(x => b.insieme.includes(x)).length; somiglianze.set(k, PESI.simile * c / (a.insieme.length + b.insieme.length - c)); }
    return somiglianze.get(k);
  };
  const attive = (p, g) => (p.giorni[g] ? p.giorni[g].voci.filter(v => v.varianti.length && !p.salta[g].has(v.pasto)) : []);
  const costoGiorno = g => {
    let c = 0;
    const tutte = persone.map(p => attive(p, g));
    tutte.forEach((voci, i) => {
      const ist = persone[i].giorni[g];
      if (ist && ist.modello != null && ist.modello !== g) c += PESI.spostato;
      for (const v of voci) {
        const x = v.varianti[v.scelta]; c += x.costo;
        for (let j = i + 1; j < tutte.length; j++) {
          let m = 0;
          for (const w of tutte[j]) if (w.pasto === v.pasto) m = Math.min(m, somiglianza(x, w.varianti[w.scelta]));
          c += m;
        }
      }
    });
    return c;
  };
  const costoPersona = p => {
    let c = 0;
    const conta = p.frequenze.map(() => 0), volte = new Map();
    let cenaPrima = [];
    for (let g = 0; g < 7; g++) {
      const voci = attive(p, g), presi = p.frequenze.map(() => new Set()), cena = [];
      for (const v of voci) {
        const x = v.varianti[v.scelta];
        x.gruppi.forEach((s, i) => { if (s) presi[i].add(v.pasto); });
        const n = volte.get(x.id) || 0; volte.set(x.id, n + 1);
        if (n) c += PRINCIPALI.has(v.pasto) ? PESI.ripetuto : PESI.ripetutoMinore;
        if (v.pasto === 'pranzo') for (const a of x.cotti) if (cenaPrima.includes(a)) c += PESI.cucinaUnaVolta;
        if (v.pasto === 'cena') cena.push(...x.cotti);
      }
      cenaPrima = cena;
      presi.forEach((s, i) => { conta[i] += s.size; });
    }
    p.frequenze.forEach((f, i) => { c += PESI.frequenza * (Math.max(0, (f.min ?? 0) - conta[i]) + Math.max(0, conta[i] - (f.max ?? Infinity))); });
    return c;
  };

  // Mosse possibili: cambiare una scelta, scambiare due giornate dello stesso piano.
  const istanzeScelte = p => p.giorni.flatMap((ist, g) => (ist ? ist.voci.filter(v => v.varianti.length > 1).map(v => [g, v]) : []));
  const mobili = persone.flatMap(p => p.gruppi.filter(gr => gr.posti.length + gr.riserva.length > 1).map(gr => [p, gr]));
  const nVoci = persone.reduce((s, p) => s + istanzeScelte(p).length, 0);
  let cg = GIORNI.map((_, g) => costoGiorno(g)), cp = persone.map(costoPersona);
  const somma = () => cg.reduce((a, b) => a + b, 0) + cp.reduce((a, b) => a + b, 0);
  const foto = () => persone.map(p => ({ giorni: [...p.giorni], scelte: [...p.giorni, ...p.gruppi.flatMap(g => g.riserva)].filter(Boolean).map(i => [i, i.voci.map(v => v.scelta)]), riserve: p.gruppi.map(g => [...g.riserva]) }));
  const ripristina = f => f.forEach((x, i) => {
    persone[i].giorni = [...x.giorni]; persone[i].gruppi.forEach((g, j) => { g.riserva = [...x.riserve[j]]; });
    for (const [ist, s] of x.scelte) ist.voci.forEach((v, j) => { v.scelta = s[j]; });
  });
  let attuale = somma(), migliore = attuale, fotoMigliore = foto();
  const passi = nVoci || mobili.length ? Math.min(40000, 4000 + 200 * nVoci) : 0;
  for (let giro = 0; giro < 3; giro++) {
    for (let t = 0; t < passi; t++) {
      const caldo = 25 * Math.pow(0.02, t / passi);
      let annulla, giorni, ip;
      if (mobili.length && (!nVoci || casuale() < 0.35)) {
        const [p, gr] = mobili[Math.floor(casuale() * mobili.length)]; ip = persone.indexOf(p);
        const a = gr.posti[Math.floor(casuale() * gr.posti.length)], r = Math.floor(casuale() * (gr.posti.length + gr.riserva.length));
        if (r < gr.posti.length) {
          const b = gr.posti[r]; if (a === b) continue;
          const fai = () => { [p.giorni[a], p.giorni[b]] = [p.giorni[b], p.giorni[a]]; };
          fai(); annulla = fai; giorni = [a, b];
        } else {
          const k = r - gr.posti.length, fai = () => { [p.giorni[a], gr.riserva[k]] = [gr.riserva[k], p.giorni[a]]; };
          fai(); annulla = fai; giorni = [a];
        }
      } else {
        ip = Math.floor(casuale() * persone.length);
        const p = persone[ip], g = Math.floor(casuale() * 7), voci = (p.giorni[g]?.voci || []).filter(v => v.varianti.length > 1);
        if (!voci.length) continue;
        const v = voci[Math.floor(casuale() * voci.length)], prima = v.scelta;
        v.scelta = Math.floor(casuale() * v.varianti.length);
        annulla = () => { v.scelta = prima; }; giorni = [g];
      }
      const vg = giorni.map(g => cg[g]), vp = cp[ip];
      giorni.forEach(g => { cg[g] = costoGiorno(g); }); cp[ip] = costoPersona(persone[ip]);
      const nuovo = attuale + giorni.reduce((s, g, i) => s + cg[g] - vg[i], 0) + cp[ip] - vp;
      if (nuovo <= attuale || casuale() < Math.exp((attuale - nuovo) / caldo)) {
        attuale = nuovo;
        if (attuale < migliore - 1e-9) { migliore = attuale; fotoMigliore = foto(); }
      } else { annulla(); giorni.forEach((g, i) => { cg[g] = vg[i]; }); cp[ip] = vp; }
    }
    ripristina(fotoMigliore); cg = GIORNI.map((_, g) => costoGiorno(g)); cp = persone.map(costoPersona); attuale = somma();
  }

  return { seme, firma: firma(stato, settimana), giorni: GIORNI.map((_, g) => Object.fromEntries(persone.map(p => {
    const ist = p.giorni[g];
    return [p.persona.id, !ist ? null : { pianoId: ist.piano.id, modello: ist.modello, voci: ist.voci.map(v => voceMenu(v, v.varianti[v.scelta])) }];
  }))) };
}
export const voceMenu = (v, x) => (x
  ? { pasto: v.pasto, componente: v.componente, nome: x.nome, ingredienti: x.ingredienti, scambi: x.scambi, ...(x.altroGiorno ? { altroGiorno: true } : {}),
    // Confronto con cio' che il piano prevedeva, per ogni piatto modificato.
    ...(x.altroGiorno || x.scambi.length ? { differenza: differenza(x.originale, x.ingredienti) } : {}) }
  : { pasto: v.pasto, componente: v.componente, scoperto: true, motivi: v.motivi, ingredienti: [], scambi: [] });

/** Impronta dei dati usati: se cambia, il menu salvato non e' piu' aggiornato. */
export function firma(stato, settimana) {
  const fine = aggiungiGiorni(settimana, 6);
  const s = JSON.stringify([5, stato.persone, stato.piani, stato.eventi.filter(e => e.tipo === 'fuori' && !e.rapido && e.data >= settimana && e.data <= fine).map(({ ordini, ...e }) => e)]);
  let h = 5381; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/** Alternative per una voce gia' nel menu. */
export function alternative(stato, menu, g, personaId, indice) {
  const persona = stato.persone.find(p => p.id === personaId), giornata = menu.giorni[g]?.[personaId];
  const piano = stato.piani.find(p => p.id === giornata?.pianoId), voce = giornata?.voci[indice];
  if (!persona || !piano || !voce) return [];
  const v = vociGiornata(piano, giornata.modello).find(x => x.pasto === voce.pasto && x.componente === voce.componente);
  return v ? scelteVoce(piano, v, scambiPer(stato, persona, piano), persona).varianti.map(x => voceMenu(v, x)) : [];
}

// ---------- controllo finale, indipendente dalla ricerca ----------
export function verifica(stato, settimana, menu) {
  // `posti`: i piatti da toccare per rimediare. `rimedio`: quei piatti vanno bene, sono solo punti dove si puo' intervenire. `segno`: cosa scrivere accanto a quei piatti.
  const avvisi = [], metti = grave => (testo, posti = [], segno = '', rimedio = false) => avvisi.push({ grave, testo, posti, segno, rimedio }), grave = metti(true), nota = metti(false);
  for (const persona of stato.persone) {
    const vietati = divieti(persona), { frequenze, contrasti } = frequenzeDi(stato, persona), senza = [], sgraditi = new Map(), voci = [];
    let cambi = 0; const saltati = [];
    const previsti = inUso(stato, persona).flatMap(p => [...p.menu.flatMap(m => m.opzioni.flatMap(o => o.ingredienti)), ...p.scambi.flatMap(x => x.alimenti)]);
    const esclusoNelGruppo = gruppo => previsti.some(i => appartiene(i, gruppo) && (ingredienteVietato(i, vietati) || (persona.nonPiace || []).some(x => piaciuto(i, x))));
    for (const c of contrasti) grave(`${persona.nome}: i piani si contraddicono sulla frequenza di "${c}". Chiedi al professionista.`);
    const conta = frequenze.map(() => 0);
    for (let g = 0; g < 7; g++) {
      const giornata = menu.giorni[g]?.[persona.id];
      if (!giornata || !giornata.voci.length) { senza.push(GIORNI[g].toLowerCase()); continue; }
      const presi = frequenze.map(() => new Set());
      for (const [indice, v] of giornata.voci.entries()) {
        if (saltato(stato, settimana, g, v.pasto, persona.id)) { saltati.push(v); continue; }
        const posto = { g, persona: persona.id, indice }; voci.push([posto, v]);
        const dove = `${persona.nome}, ${GIORNI[g].toLowerCase()} ${NOMI_PASTI[v.pasto].toLowerCase()}`;
        if (v.scoperto) { nota(`${dove}: da scegliere. Il piano prevede solo piatti con ${v.motivi.join(', ')} e non ho trovato un'alternativa sicura.`, [posto], 'nessuna alternativa sicura'); cambi++; continue; }
        if (fuoriPiano(v)) cambi++;
        const male = v.ingredienti.map(i => ingredienteVietato(i, vietati)).find(Boolean) || (v.scambi.length ? null : nomeVietato(v, vietati));
        if (male) grave(`${dove}: "${v.nome}" contiene ${male}. Rigenera il menu.`, [posto], `contiene ${male}`);
        for (const i of v.ingredienti) if ((persona.nonPiace || []).some(x => piaciuto(i, x))) sgraditi.set(i.alimento, [...(sgraditi.get(i.alimento) || []), posto]);
        frequenze.forEach((f, i) => { if ((!f.pasti.length || f.pasti.includes(v.pasto)) && v.ingredienti.some(x => appartiene(x, f.gruppo))) presi[i].add(v.pasto); });
      }
      presi.forEach((s, i) => { conta[i] += s.size; });
    }
    if (senza.length) nota(`${persona.nome}: il piano non prevede nulla per ${senza.join(', ')}.`);
    // Piatti con un'alternativa che toglie (o aggiunge) il gruppo di alimenti contato.
    const ha = (v, f) => v.ingredienti.some(x => appartiene(x, f.gruppo));
    const rimedi = (f, togliere) => voci.filter(([p, v]) => (!f.pasti.length || f.pasti.includes(v.pasto)) && !v.scoperto && ha(v, f) === togliere
      && alternative(stato, menu, p.g, p.persona, p.indice).some(a => !a.scoperto && ha(a, f) !== togliere)).map(([p]) => p);
    const sbilancio = (dillo, testo, f, togliere, segno) => { const posti = rimedi(f, togliere); dillo(testo + (posti.length ? '' : ' Nel menu non c\'è un piatto da cambiare per rimediare: parlane con chi ha scritto il piano.'), posti, segno, true); };
    // Un pasto fuori casa che avrebbe contato per quel gruppo spiega la mancanza: e' una scelta, non un errore.
    const fuoriCasa = f => saltati.some(v => (!f.pasti.length || f.pasti.includes(v.pasto)) && ha(v, f));
    frequenze.forEach((f, i) => {
      // Se ci sono sostituzioni, lo scostamento e' una conseguenza attesa e non un errore.
      const attesa = cambi || esclusoNelGruppo(f.gruppo), dillo = attesa ? nota : grave, perche = attesa ? ' Dipende dagli alimenti esclusi o sostituiti.' : '';
      const fuori = fuoriCasa(f);
      if (f.min != null && conta[i] < f.min) sbilancio(fuori ? nota : dillo, `${persona.nome}: ${f.gruppo} ${conta[i]} volte, il piano ne chiede almeno ${f.min}.${fuori ? ' Dipende dai pasti fuori casa.' : perche}`, f, false, `qui puoi aggiungere ${f.gruppo}`);
      if (f.max != null && conta[i] > f.max) sbilancio(dillo, `${persona.nome}: ${f.gruppo} ${conta[i]} volte, il piano ne ammette al massimo ${f.max}.${perche}`, f, true, `contiene ${f.gruppo}, sopra il massimo`);
    });
    for (const [a, posti] of sgraditi) nota(`${persona.nome}: c'è ancora un alimento non gradito (${a}).`, posti, `non gradito: ${a}`);
  }
  return avvisi;
}

/** Vero se la voce contiene una sostituzione che il piano non prevede per quel pasto. */
export const fuoriPiano = v => !!v.altroGiorno || v.scambi.some(s => s.proposta);

/** Cotture da unire: stesso alimento a cena e al pranzo del giorno dopo. */
export function cottureUnite(stato, settimana, menu) {
  const out = [];
  const usi = (g, pasto) => {
    const m = new Map();
    for (const p of stato.persone) for (const v of menu.giorni[g]?.[p.id]?.voci || []) {
      if (v.pasto !== pasto || saltato(stato, settimana, g, pasto, p.id)) continue;
      for (const i of v.ingredienti) if (i.qta != null && cucinabile(i.alimento)) {
        const k = chiave(i.alimento) + '|' + i.unita, u = m.get(k) || { nome: i.alimento, unita: i.unita, qta: 0 };
        u.qta += i.qta; m.set(k, u);
      }
    }
    return m;
  };
  for (let g = 0; g < 6; g++) {
    const dopo = usi(g + 1, 'pranzo');
    for (const [k, u] of usi(g, 'cena')) if (dopo.has(k)) out.push({ giorno: g, nome: u.nome, unita: u.unita, cena: u.qta, pranzo: dopo.get(k).qta });
  }
  return out;
}
