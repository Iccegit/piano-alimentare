// Proposta di menu settimanale. Non inventa: sceglie solo fra opzioni e scambi scritti nei piani.
import { chiave, contiene } from './testo.js';
import { divieti, ingredienteVietato, nomeVietato, appartiene, cucinabile } from './alimenti.js';
import { proposte, DA_DEFINIRE } from './sostituti.js';
import { differenza } from './confronto.js';
import { accordoVoci, conIlResto, concreti, base, raro, menoUsato, tipoDi } from './abbinamenti.js';
import { GIORNI, PASTI, NOMI_PASTI } from './formato.js';

const PESI = { frequenza: 100, sgradito: 150, gradito: -3, scambio: 2, versione: 8, proposta: 14, altroGiorno: 12, senza: 30, insieme: -8, simile: -4, spostato: 1, ripetuto: 3, ripetutoMinore: 1.5, cucinaUnaVolta: -2, raro: 4, menoUsato: 4, generico: 25, stessoSecondo: 10, verduraInPiu: 3, liberoSpostato: 20 };
/** Da quanto stona (-2) a quanto e' classico (2) l'accostamento fra due parti dello stesso pasto. */
const ACCORDO = { '-2': 24, '-1': 9, 0: 0, 1: -3, 2: -6 };
const VERDURE_DIVERSE = 7; // in una settimana: di piu' vuol dire comprarne troppe in quantita' piccole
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

function candidati(ing, scambi, pasto, vietati, persona, altri, mese) {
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
  // "Verdura", "pesce", "carne magra": il piano lascia scegliere, l'app propone alimenti precisi e tiene la voce generica in fondo.
  return { motivo, out: out.flatMap(c => {
    const x = c.ing && !c.proposta && concreti(c.ing, mese, vietati, altri);
    return x ? [...x.map(i => ({ ...c, ing: i, scelto: c.ing.alimento })), { ...c, costo: (c.costo || 0) + PESI.generico }] : [c];
  }) };
}

/** Piatti che il piano riserva a certe occasioni: restano fra le scelte, ma non vengono proposti da soli. */
const OCCASIONALE = /\boccasional|\ball'occasione|\bprima (della|delle|di una) (partit|gar)/i;
/** Tutte le scelte ammesse per un componente di un pasto, dalla meno costosa. */
export function variantiDi(opzioni, scambi, persona, pasto, mese) {
  const vietati = divieti(persona), tutte = [], motivi = new Set();
  for (const o of opzioni) {
    // Il nome puo' suggerire cibi che questa persona non puo' mangiare ("es. pizza"): in quel caso si tace.
    if (o.libero) { tutte.push({ nome: nomeVietato(o, vietati) ? 'Pasto libero' : o.nome, libero: true, ingredienti: [], scambi: [], scelti: [], originale: [], costo: PESI.generico }); continue; }
    const nv = nomeVietato(o, vietati);
    if (nv) { motivi.add(nv); continue; }
    let fascio = [{ ingredienti: [], scambi: [], scelti: [], costo: 0 }];
    for (const ing of o.ingredienti) {
      const { out, motivo } = candidati(ing, scambi, pasto, vietati, persona, o.ingredienti.length > 1, mese);
      if (motivo && !out.length) motivi.add(motivo);
      fascio = fascio.flatMap(v => out.map(c => ({
        ingredienti: c.ing ? [...v.ingredienti, c.ing] : v.ingredienti,
        scambi: c.da ? [...v.scambi, { da: c.da, a: c.ing?.alimento ?? null, ...(c.proposta ? { proposta: true } : {}) }] : v.scambi,
        scelti: c.scelto ? [...v.scelti, { da: c.scelto, a: c.ing.alimento }] : v.scelti,
        costo: v.costo + (c.costo || 0) + (c.ing ? (raro(c.ing) ? PESI.raro : menoUsato(c.ing) ? PESI.menoUsato : 0) : 0) + (c.da && !c.obbligato && !c.proposta ? PESI.scambio : 0) + (c.ing ? gusto(c.ing, persona) : 0),
      }))).filter(v => v.ingredienti.length || v.scambi.length < o.ingredienti.length).sort((a, b) => a.costo - b.costo).slice(0, MAX_VARIANTI);
    }
    for (const v of fascio) {
      if (!v.ingredienti.length) continue;
      // I gusti sul nome del piatto valgono solo se il piatto e' rimasto quello originale.
      const extra = v.scambi.length ? 0 : (persona.nonPiace || []).some(x => contiene(o.nome, x) && !v.ingredienti.some(i => piaciuto(i, x))) ? PESI.sgradito : 0, raramente = OCCASIONALE.test(o.nome) ? PESI.generico : 0;
      const nome = v.scelti.length && o.ingredienti.length === 1 ? v.scelti[0].a[0].toUpperCase() + v.scelti[0].a.slice(1) : o.nome;
      tutte.push({ nome, ...v, originale: o.ingredienti, costo: v.costo + extra + raramente });
    }
  }
  // Lo stesso alimento puo' stare sia fra le opzioni sia in una tabella di scambio: resta la scelta piu' vicina al piano.
  const viste = new Set(), chiaveDi = v => v.libero ? 'libero ' + v.nome : v.ingredienti.map(i => `${chiave(i.alimento)}|${i.qta}|${i.unita}`).sort().join('+');
  return { varianti: tutte.sort((a, b) => a.costo - b.costo).filter(v => !viste.has(chiaveDi(v)) && viste.add(chiaveDi(v))).slice(0, MAX_VARIANTI * 2), motivi: [...motivi] };
}
/** Varianti di una voce del piano. Se nessuna va bene cosi' com'e', aggiunge lo stesso pasto delle altre giornate. */
export function scelteVoce(piano, voce, scambi, persona, mese) {
  const r = variantiDi(voce.opzioni, scambi, persona, voce.pasto, mese);
  const base = voce.opzioni[0].ingredienti;
  const pulita = v => v.scambi.every(s => !s.proposta) && v.costo < PESI.sgradito - 5;
  if (r.varianti.some(pulita)) return r;
  const altre = piano.menu.filter(m => m !== voce && m.pasto === voce.pasto && m.componente === voce.componente).flatMap(m => m.opzioni).filter(o => !o.libero);
  const extra = variantiDi(altre, scambi, persona, voce.pasto, mese).varianti.filter(pulita).map(v => ({ ...v, altroGiorno: true, originale: base, costo: v.costo + PESI.altroGiorno }));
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
  const casuale = generatore(seme), numeri = new Map(), mese = Number(settimana.slice(5, 7));
  const num = k => { if (!numeri.has(k)) numeri.set(k, numeri.size); return numeri.get(k); };
  const persone = stato.persone.map(persona => {
    const { frequenze } = frequenzeDi(stato, persona);
    const memo = new Map();
    const istanza = (piano, modello) => {
      const scambi = scambiPer(stato, persona, piano);
      return { piano, modello, voci: vociGiornata(piano, modello).map(v => {
        if (!memo.has(v)) {
          const r = scelteVoce(piano, v, scambi, persona, mese);
          for (const x of r.varianti) {
            x.id = num('v' + x.ingredienti.map(i => base(i.alimento)).sort().join('+'));
            x.insieme = [...new Set(x.ingredienti.map(i => num('a' + base(i.alimento))))];
            // "Opzione 3: pancake alla banana" e "Opzione 3: pancake con yogurt", "Porridge (...)" con frutti diversi: quasi la stessa cosa.
            x.famiglia = num('f' + x.nome.match(/^(opzione\s*\d+|[^:,(]*)/i)[0].trim().toLowerCase());
            const t = x.ingredienti.map(tipoDi).filter(Boolean);
            x.secondo = PRINCIPALI.has(v.pasto) ? t.find(y => y.ruolo === 'proteina')?.tipo : null;
            x.abituale = t.length > 0 && t.every(y => ['pasta', 'riso', 'pane', 'patate'].includes(y.tipo));
            x.verdure = PRINCIPALI.has(v.pasto) ? x.scelti.filter(y => x.ingredienti.some(i => i.alimento === y.a && tipoDi(i)?.ruolo === 'verdura')).map(y => num('a' + base(y.a))) : [];
            x.cotti = x.ingredienti.filter(i => cucinabile(i.alimento)).map(i => num('a' + chiave(i.alimento)));
            x.gruppi = frequenze.map((f, i) => ((!f.pasti.length || f.pasti.includes(v.pasto)) && x.ingredienti.some(y => appartiene(y, f.gruppo)) ? i : -1)).filter(i => i >= 0);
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
    const k = a.id < b.id ? a.id * 1e6 + b.id : b.id * 1e6 + a.id;
    if (!somiglianze.has(k)) { const c = a.insieme.filter(x => b.insieme.includes(x)).length; somiglianze.set(k, PESI.simile * c / (a.insieme.length + b.insieme.length - c)); }
    return somiglianze.get(k);
  };
  const accordi = new Map();
  const intesa = (a, b) => {
    const k = a.id * 1e6 + b.id;
    if (!accordi.has(k)) accordi.set(k, ACCORDO[accordoVoci(a, b)]);
    return accordi.get(k);
  };
  const attive = (p, g) => { // le stesse per tutta la ricerca: si calcolano una volta sola
    const ist = p.giorni[g];
    if (!ist) return [];
    ist.attive ??= [];
    return ist.attive[g] ??= ist.voci.filter(v => v.varianti.length && !p.salta[g].has(v.pasto));
  };
  const costoGiorno = g => {
    let c = 0;
    const tutte = persone.map(p => attive(p, g));
    tutte.forEach((voci, i) => {
      const ist = persone[i].giorni[g];
      if (ist && ist.modello != null && ist.modello !== g) c += PESI.spostato + (ist.voci.some(v => v.varianti[v.scelta]?.libero) ? PESI.liberoSpostato : 0);
      for (const [n, v] of voci.entries()) {
        const x = v.varianti[v.scelta]; c += x.costo;
        if (PRINCIPALI.has(v.pasto)) for (let j = n + 1; j < voci.length; j++) if (voci[j].pasto === v.pasto) c += intesa(x, voci[j].varianti[voci[j].scelta]);
        for (let j = i + 1; j < tutte.length; j++) {
          let m = 0;
          for (const w of tutte[j]) if (w.pasto === v.pasto) m = Math.min(m, somiglianza(x, w.varianti[w.scelta]));
          c += PRINCIPALI.has(v.pasto) ? m : m / 8; // uno spuntino uguale non fa risparmiare lavoro
        }
      }
    });
    return c;
  };
  // Contatori riusati a ogni passo: questa funzione viene chiamata decine di migliaia di volte.
  const volte = new Int32Array(numeri.size), toccati = [];
  const segna = k => { if (!volte[k]) toccati.push(k); return volte[k]++; };
  const costoPersona = p => {
    let c = 0, cenaPrima = [], verdure = 0;
    const conta = p.frequenze.map(() => 0);
    for (let g = 0; g < 7; g++) {
      const presi = p.frequenze.map(() => 0);
      let cena = [], aPranzo = null, aCena = null;
      for (const v of attive(p, g)) {
        const x = v.varianti[v.scelta], bit = 1 << PASTI.indexOf(v.pasto);
        for (const i of x.gruppi) if (!(presi[i] & bit)) { presi[i] |= bit; conta[i]++; }
        if (PRINCIPALI.has(v.pasto)) {
          // Poche verdure da comprare, ma mai la stessa piu' di due o tre volte.
          for (const y of x.verdure) { const n = segna(y); if (!n) verdure++; else if (n > 1) c += PESI.ripetuto * (n - 1); }
          if (!x.verdure.length && segna(x.id) > (x.abituale ? 1 : 0)) c += PESI.ripetuto;
          if (v.pasto === 'pranzo') { aPranzo ??= x.secondo; for (const a of x.cotti) if (cenaPrima.includes(a)) c += PESI.cucinaUnaVolta; }
          else { aCena ??= x.secondo; if (x.cotti.length) cena = cena.concat(x.cotti); }
        } else c += PESI.ripetutoMinore * segna(x.famiglia); // piu' si ripete, piu' pesa
      }
      if (aPranzo && aPranzo === aCena) c += PESI.stessoSecondo;
      cenaPrima = cena;
    }
    for (const k of toccati) volte[k] = 0;
    toccati.length = 0;
    if (verdure > VERDURE_DIVERSE) c += PESI.verduraInPiu * (verdure - VERDURE_DIVERSE);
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

  return { seme, mese, firma: firma(stato, settimana), giorni: GIORNI.map((_, g) => Object.fromEntries(persone.map(p => {
    const ist = p.giorni[g];
    return [p.persona.id, !ist ? null : { pianoId: ist.piano.id, modello: ist.modello, voci: ist.voci.map(v => voceMenu(v, v.varianti[v.scelta])) }];
  }))) };
}
export const voceMenu = (v, x) => (x
  ? { pasto: v.pasto, componente: v.componente, nome: x.nome, ingredienti: x.ingredienti, scambi: x.scambi, ...(x.scelti.length ? { scelti: x.scelti } : {}), ...(x.altroGiorno ? { altroGiorno: true } : {}), ...(x.libero ? { libero: true } : {}),
    // Confronto con cio' che il piano prevedeva, per ogni piatto modificato.
    ...(x.altroGiorno || x.scambi.length ? { differenza: differenza(x.originale, x.ingredienti) } : {}) }
  : { pasto: v.pasto, componente: v.componente, scoperto: true, motivi: v.motivi, ingredienti: [], scambi: [] });

/** Testo sempre uguale per dati uguali: Firestore non conserva l'ordine dei campi. */
const canonico = x => (Array.isArray(x) ? `[${x.map(canonico)}]` : x && typeof x === 'object' ? `{${Object.keys(x).filter(k => x[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canonico(x[k]))}}` : JSON.stringify(x ?? null));
function impronta(x) { const s = canonico(x); let h = 5381; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }
const perId = (a, b) => (a.id < b.id ? -1 : 1);
/**
 * Impronta dei dati usati, divisa per persona: chi non puo' vedere il piano di un altro confronta comunque il resto.
 * I dati per le quantita' indicative non entrano: il menu non dipende da loro.
 */
export function firma(stato, settimana) {
  const fine = aggiungiGiorni(settimana, 6), eventi = stato.eventi.filter(e => e.tipo === 'fuori' && !e.rapido && e.data >= settimana && e.data <= fine).map(({ id, data, pasti, persone }) => ({ id, data, pasti, persone })).sort(perId);
  return { v: 8, eventi: impronta(eventi), gusti: Object.fromEntries(stato.persone.map(p => [p.id, impronta([p.allergeni, p.altreAllergie || [], p.piace || [], p.nonPiace || [], p.pianoPerGiorno])])),
    piani: Object.fromEntries(stato.persone.map(p => [p.id, impronta(stato.piani.filter(x => x.personaId === p.id).sort(perId))])) };
}
const uguali = (a, b, senza = []) => canonico(Object.entries(a || {}).filter(([k]) => !senza.includes(k)).sort()) === canonico(Object.entries(b || {}).filter(([k]) => !senza.includes(k)).sort());
/** Vero se il menu e' stato calcolato con i dati di adesso. Dei piani che non si possono vedere non si sa nulla. */
export function aggiornato(stato, settimana, menu) {
  const f = firma(stato, settimana), m = menu.firma || {}, riservati = stato.persone.filter(p => p.riservato).map(p => p.id);
  return m.v === f.v && m.eventi === f.eventi && uguali(m.gusti, f.gusti) && uguali(m.piani, f.piani, riservati);
}
/** I piatti di una persona si possono cambiare a mano finche' il suo piano e' quello usato per il menu. */
export const stessoPiano = (stato, settimana, menu, id) => { const f = firma(stato, settimana); return menu.firma?.v === f.v && menu.firma.piani?.[id] === f.piani[id]; };

/** Alternative per una voce gia' nel menu. */
export function alternative(stato, menu, g, personaId, indice) {
  const persona = stato.persone.find(p => p.id === personaId), giornata = menu.giorni[g]?.[personaId];
  const piano = stato.piani.find(p => p.id === giornata?.pianoId), voce = giornata?.voci[indice];
  if (!persona || !piano || !voce) return [];
  const v = vociGiornata(piano, giornata.modello).find(x => x.pasto === voce.pasto && x.componente === voce.componente);
  if (!v) return [];
  // Prima quello che sta bene con il resto del pasto, che resta com'e'.
  const resto = giornata.voci.filter((x, i) => i !== indice && x.pasto === voce.pasto), peso = x => x.costo - 4 * conIlResto(x, resto);
  return scelteVoce(piano, v, scambiPer(stato, persona, piano), persona, menu.mese).varianti.map(x => [peso(x), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => voceMenu(v, x));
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
    const conta = frequenze.map(() => 0); let liberi = 0;
    for (let g = 0; g < 7; g++) {
      liberi += ['pranzo', 'cena'].filter(q => saltato(stato, settimana, g, q, persona.id)).length;
      const giornata = menu.giorni[g]?.[persona.id];
      if (!giornata || !giornata.voci.length) { senza.push(GIORNI[g].toLowerCase()); continue; }
      const presi = frequenze.map(() => new Set());
      for (const [indice, v] of giornata.voci.entries()) {
        if (saltato(stato, settimana, g, v.pasto, persona.id)) { saltati.push(v); continue; }
        if (v.libero) { if (PRINCIPALI.has(v.pasto)) liberi++; continue; }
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
    const diBase = inUso(stato, persona).every(x => x.base);
    const sbilancio = (dillo, testo, f, togliere, segno) => { const posti = rimedi(f, togliere); dillo(testo + (posti.length ? '' : ' Nel menu non c\'è un piatto da cambiare per rimediare: ' + (diBase ? 'per compensare chiedi a un professionista.' : 'parlane con chi ha scritto il piano.')), posti, segno, true); };
    // Un pasto fuori casa che avrebbe contato per quel gruppo spiega la mancanza: e' una scelta, non un errore.
    const fuoriCasa = f => saltati.some(v => (!f.pasti.length || f.pasti.includes(v.pasto)) && ha(v, f));
    frequenze.forEach((f, i) => {
      if (/\bliber[oi]\b/i.test(f.gruppo)) { // il pasto libero non e' un alimento: si segna come evento
        if (f.min != null && liberi < f.min) nota(`${persona.nome}: il piano prevede ${f.min === 1 ? 'un pasto libero' : f.min + ' pasti liberi'} a settimana. Per usarlo, aggiungi un evento fuori casa nella sezione Eventi.`);
        if (f.max != null && liberi > f.max) nota(`${persona.nome}: ${liberi} pasti fuori casa, il piano prevede ${f.max === 1 ? 'un solo pasto libero' : f.max + ' pasti liberi'} a settimana.`);
        return;
      }
      // Se ci sono sostituzioni, lo scostamento e' una conseguenza attesa e non un errore.
      const attesa = cambi || esclusoNelGruppo(f.gruppo), dillo = attesa ? nota : grave, perche = attesa ? ' Dipende dagli alimenti esclusi o sostituiti.' : '';
      const fuori = fuoriCasa(f);
      if (f.min != null && conta[i] < f.min) sbilancio(fuori ? nota : dillo, `${persona.nome}: ${f.gruppo} ${conta[i]} volte, ${diBase ? 'le linee guida ne consigliano' : 'il piano ne chiede'} almeno ${f.min}.${fuori ? ' Dipende dai pasti fuori casa.' : perche}`, f, false, `qui puoi aggiungere ${f.gruppo}`);
      if (f.max != null && conta[i] > f.max) sbilancio(dillo, `${persona.nome}: ${f.gruppo} ${conta[i]} volte, ${diBase ? 'le linee guida ne consigliano' : 'il piano ne ammette'} al massimo ${f.max}.${perche}`, f, true, `contiene ${f.gruppo}, sopra il massimo`);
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
