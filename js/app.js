import { $, h, icona, bottone, campo, spunte, lette, elenco, messaggio, apri, chiudi, annulla, copia } from './elementi.js';
import { rete, avvia, inCasa, gestisce, sonoIo, puoPiatti, sezioneCasa, chiSei } from './casa.js';
import { carica, salva, vuoto, normalizza, nuovoId, eChiave, profilo } from './stato.js';
import { leggiRisposta, validaPiano, RICHIESTA, GIORNI, PASTI, NOMI_PASTI } from './formato.js';
import { ALLERGENI, REPARTI, POSTI, codiceAllergene } from './alimenti.js';
import { separa, sconosciuti } from './gusti.js';
import { generaMenu, verifica, aggiornato, stessoPiano, alternative, cottureUnite, lunediDi, aggiungiGiorni, saltato, eventiDi, fuoriPiano, pianiDi } from './motore.js';
import { componi, conIlResto, comune } from './abbinamenti.js';
import { fabbisogno, conMisure, riduzioneNegata, traguardo, taraturaDi, porzioniDi, conStima, etaDi, minorenne, SESSI, ATTIVITA, OBIETTIVI } from './fabbisogno.js';
import { FONTE_ENERGIA, FONTE_BASALE, FONTE_PORZIONI } from './tabelle.js';
import { calcolaSpesa, formatta, quantita, quanto, presa } from './spesa.js';
import { testoDifferenza, rilevante, differenza, apporto } from './confronto.js';
import { PRODOTTI, FONTE_MC, ALLERGENI_MC, MENU_RAPIDI } from './mcdonalds.js';
import { righe, totale, nonAdatto, daVerificare, previsto } from './fuori.js';
import { FONTE } from './nutrienti.js';
import { PIANO_GIORNI, PIANO_OPZIONI } from './esempio.js';
import { menuBase, baseNegata, FONTE_BASE } from './base.js';
import { calorieVisibili, caloriePasto, sommaCalorie, testoCalorie } from './calorie.js';

const oggi = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const dataBreve = iso => `${Number(iso.slice(8))} ${MESI[Number(iso.slice(5, 7)) - 1]}`;
let { stato, errore } = carica();
let scheda = 'menu', settimana, giorno;
/** Cambia settimana e sceglie il giorno da mostrare: oggi, se cade in quella settimana. */
function vaiSettimana(s) { settimana = s; const n = GIORNI.findIndex((_, g) => aggiungiGiorni(s, g) === oggi()); giorno = { n: Math.max(0, n), tutti: false }; }
vaiSettimana(lunediDi(oggi()));
const aperti = new Map();

/** In casa si inviano solo le differenze, sul dispositivo si salva tutto. */
function registra() {
  if (inCasa()) { if (rete.fase === 'casa') { stimeCondivise(); rete.casa.registra(stato); } }
  else try { salva(stato); } catch { messaggio('Attenzione: il dispositivo non riesce a salvare i dati. Scarica un backup.'); }
  disegna();
}

/** Porzioni indicative salvate nel menu: servono a chi cucina e fa la spesa ma non vede le misure degli altri. */
function stimeCondivise() {
  const da = lunediDi(oggi());
  for (const [s, m] of Object.entries(stato.menu)) if (s >= da) for (const p of stato.persone) if (!p.riservato && puoPiatti(p.id) && m.giorni[0]?.[p.id] !== undefined) {
    const x = porzioniDi(m.giorni, p); if (x) (m.porzioni ||= {})[p.id] = x; else if (m.porzioni) delete m.porzioni[p.id];
  }
}
/** Le novita' dagli altri telefoni aspettano che si finisca con la finestra aperta o con il testo che si sta scrivendo. */
let attesa = false;
const occupato = () => $('finestra').open || (document.activeElement?.matches('#vista input:not([type=checkbox])') && !!document.activeElement.value);
function arriva() {
  if (!rete.casa) return;
  attesa = occupato(); if (attesa) return;
  try { const s = rete.casa.prendi(); if (s) { stato = s; disegna(); } }
  catch (e) { rete.fase = 'carico'; disegna(); messaggio('Dati della casa non leggibili: ' + e.message); } // meglio fermarsi che scrivere partendo da dati a meta'
}
$('finestra').addEventListener('close', () => attesa && arriva());
$('vista').addEventListener('focusout', () => setTimeout(() => attesa && arriva()));

// ---------- Menu ----------
function crea(seme) {
  if (!gestisce()) return messaggio('Il menu lo crea chi gestisce la casa');
  if (rete.casa && settimana < rete.casa.da) return messaggio('Settimana troppo lontana');
  if (!stato.piani.some(p => p.menu.length)) return messaggio('Prima carica almeno un piano, nella sezione Persone');
  stato.menu[settimana] = generaMenu(stato, settimana, seme);
  registra();
}
const chiamato = i => comune(i.alimento, i.unita === 'pz' && i.qta === 1);
const descrivi = v => v.ingredienti.map(i => `${chiamato(i)} ${quanto(i).replaceAll(' ', '\u00a0')}`.trim()).join(', ');
const testoScambi = v => v.scambi.map(s => (s.a ? `${comune(s.a)} al posto di ${comune(s.da)}` : `senza ${comune(s.da)}`)).join(', ');
/** Con una sostituzione il nome originale ingannerebbe ("Merluzzo con insalata" senza merluzzo). */
const titolo = v => {
  const solo = v.ingredienti.length === 1 && v.ingredienti[0].alimento.toLowerCase() === v.nome.toLowerCase(), t = solo ? chiamato(v.ingredienti[0]) : !v.scambi.length ? v.nome : v.ingredienti.map(chiamato).filter(n => !/^(olio|sale)\b/i.test(n)).join(', ') || v.nome;
  return t[0].toUpperCase() + t.slice(1);
};
/** Voce come va mostrata a quella persona: con le quantita' indicative dove il piano non le scrive. */
const vistaDi = (v, p) => { const m = stato.menu[settimana], cal = m && m.giorni[0]?.[p.id] ? taratura(m, p) : undefined; return { ...v, ingredienti: v.ingredienti.map(i => conStima(i, p, v.pasto, cal)) }; };
/** Per i valori nutrizionali: ai minorenni non si mostrano calorie calcolate su quantita' stimate. */
const perValori = (v, p) => (minorenne(p) || p.riservato ? v : vistaDi(v, p));
let tarature = new Map();
function taratura(m, p) { if (!tarature.has(p.id)) tarature.set(p.id, taraturaDi(m, p)); return tarature.get(p.id); }
/** Nome del piatto di una persona, se il pasto e' fatto di alimenti sciolti ("Quinoa con ceci e zucca"). */
const piattoDi = (m, g, pasto, id) => (pasto === 'pranzo' || pasto === 'cena' ? componi((m.giorni[g]?.[id]?.voci || []).filter(v => v.pasto === pasto)) : null);
const daScelta = v => (v.scelti?.length ? h('span', { class: 'tenue' }, `Il piano dice "${[...new Set(v.scelti.map(s => s.da))].join('", "')}": l'alimento lo propone l'app`) : null);
/** Ingredienti da scrivere sotto il titolo: niente se direbbero solo la stessa cosa. */
const sotto = v => { const t = v.ingredienti.length === 1 && chiamato(v.ingredienti[0]).toLowerCase() === titolo(v).toLowerCase() ? quanto(v.ingredienti[0]).replaceAll(' ', '\u00a0') : descrivi(v); return t.toLowerCase() === titolo(v).toLowerCase() ? '' : t; };
const manca = (...v) => {
  const senza = v.flatMap(x => x.ingredienti).filter(i => !apporto(i)), nomi = l => [...new Set(l.map(chiamato))].join(', ');
  const q = nomi(senza.filter(i => i.qta == null)), n = nomi(senza.filter(i => i.qta != null)), t = [q && `quantità non indicata per: ${q}`, n && `manca il valore di: ${n}`].filter(Boolean);
  return t.length ? ` (${t.join('; ')})` : '';
};
const confronto = v => ('differenza' in v && (v.differenza || !v.ingredienti.some(i => i.qta == null && !i.unita)) ? h('span', { class: v.differenza && rilevante(v.differenza) ? 'rilevante' : 'tenue' }, testoDifferenza(v.differenza) + (v.differenza ? '' : manca(v))) : null);
const etichetta = v => (fuoriPiano(v) ? h('span', { class: 'proposta' }, v.altroGiorno ? 'Proposta: piatto di un\'altra giornata del piano' + (v.scambi.length ? ', con ' + testoScambi(v) : '') : 'Proposta: ' + testoScambi(v)) : v.scambi.length ? h('span', { class: 'tenue' }, 'Scambio previsto dal piano: ' + testoScambi(v)) : null);

const puntini = 'M5 12h.01M12 12h.01M19 12h.01';
/** Sezione richiudibile: resta aperta o chiusa anche quando la pagina si ridisegna. */
const richiudibile = (id, classe, aperta, ...figli) => h('details', { class: classe, open: aperti.get(id) ?? aperta, ontoggle: e => aperti.set(id, e.target.open) }, ...figli);
const vecchio = m => !aggiornato(stato, settimana, m);
const avvisoVecchio = m => h('div', { class: 'avviso grave' }, h('b', {}, 'Menu non aggiornato. '), 'Dopo la creazione sono cambiati persone, piani, eventi o i valori nutrizionali dell\'app.' + (gestisce() ? '' : ' Chiedi a chi gestisce la casa di rigenerarlo.'), gestisce() ? h('div', { class: 'azioni' }, bottone('Rigenera', () => crea(m.seme), 'primario')) : null);

function vistaMenu() {
  if (inCasa() && !gestisce() && !stato.menu[settimana]) return h('section', { class: 'scheda' }, h('h2', {}, 'Nessun menu per questa settimana'), h('p', { class: 'tenue' }, 'Lo prepara chi gestisce la casa: quando è pronto compare qui.'));
  if (!stato.piani.length && gestisce()) return h('section', { class: 'scheda' }, h('h2', {}, 'Per iniziare'),
    h('p', {}, 'Aggiungi le persone, le loro allergie e i piani del professionista. L\'app propone un menu comune e prepara le liste della spesa. Chi non ha un piano può partire da un menu di base.'),
    h('div', { class: 'azioni' }, bottone('Aggiungi una persona', () => { scheda = 'persone'; disegna(); finestraPersona(); }, 'primario'), inCasa() ? null : bottone('Prova con un esempio', esempio)));
  const m = stato.menu[settimana];
  if (!m) return h('section', { class: 'scheda' }, h('h2', {}, 'Nessun menu per questa settimana'), h('p', { class: 'tenue' }, 'Prima di crearlo, inserisci cene fuori e feste nella sezione Eventi.'), h('div', { class: 'azioni' }, bottone('Crea il menu', () => crea(1), 'primario')));
  const avvisi = verifica(stato, settimana, m), cotture = cottureUnite(stato, settimana, m), daRifare = vecchio(m);
  const elencoDi = righe => h('ul', {}, righe.map(r => h('li', {}, r)));
  // Se il piano e' cambiato, o il piatto e' di un'altra persona, niente pulsanti che non funzionano.
  const cambiabile = x => puoPiatti(x.persona) && stessoPiano(stato, settimana, m, x.persona);
  const vaiA = x => {
    const p = stato.persone.find(q => q.id === x.persona), v = m.giorni[x.g][x.persona].voci[x.indice], t = `${GIORNI[x.g]} ${NOMI_PASTI[v.pasto].toLowerCase()}: ${v.scoperto ? 'da scegliere' : titolo(v)}`;
    return h('button', { type: 'button', class: 'vai', onclick: () => { vaiGiorno(x.g); finestraPiatto(m, x.g, [{ p, i: x.indice, v }]); } }, t);
  };
  const lista = tutti => { const posti = tutti.filter(cambiabile); return posti.length > 4 ? h('details', {}, h('summary', {}, `Mostra i ${posti.length} piatti`), posti.map(vaiA)) : posti.map(vaiA); };
  const rigaAvviso = a => [a.testo, a.posti.some(cambiabile) ? [h('span', { class: 'tenue' }, ' Tocca per cambiare:'), lista(a.posti)] : null];
  const proposte = stato.persone.map(p => [p.nome, proposteDi(m).filter(x => x.persona === p.id)]).filter(x => x[1].length);
  const segni = new Map(); for (const a of avvisi) for (const x of a.posti) { const k = `${x.g}|${x.persona}|${x.indice}`; segni.set(k, [...(segni.get(k) || []), a]); }
  const gravi = avvisi.filter(a => a.grave), note = avvisi.filter(a => !a.grave), nProposte = proposte.reduce((n, x) => n + x[1].length, 0);
  const cottura = c => `${c.nome[0].toUpperCase() + c.nome.slice(1)}: ${GIORNI[c.giorno].toLowerCase()} a cena prepara anche il pranzo di ${GIORNI[c.giorno + 1].toLowerCase()} (${formatta(c.cena, c.unita)} + ${formatta(c.pranzo, c.unita)}). Conserva subito in frigo.`;
  const cucina = cotture.filter(c => !giorno.tutti && c.giorno === giorno.n || giorno.tutti);
  return [
    daRifare && avvisoVecchio(m),
    gravi.length ? h('div', { class: 'avviso grave' }, h('b', {}, 'Da sistemare'), elencoDi(gravi.map(rigaAvviso))) : null,
    note.length || nProposte ? richiudibile('note', 'avviso', false, h('summary', {}, [nProposte && (nProposte === 1 ? '1 piatto adattato' : nProposte + ' piatti adattati'), note.length && (note.length === 1 ? '1 nota sul piano' : note.length + ' note sul piano')].filter(Boolean).join(', ')),
      nProposte ? [h('h3', {}, 'Sostituzioni proposte'), elencoDi(proposte.map(([n, q]) => [`${n}: ${q.length === 1 ? '1 piatto adattato' : q.length + ' piatti adattati'} ad allergie e gusti`, lista(q)])), h('p', { class: 'tenue' }, 'Nella striscia dei giorni hanno un pallino. Le quantità sostituite sono calcolate su valori medi (' + FONTE + '), non prescritte: falle confermare da chi ha scritto il piano.')] : null,
      note.length ? [h('h3', {}, 'Da sapere'), elencoDi(note.map(rigaAvviso))] : null) : null,
    giorno.tutti ? GIORNI.map((_, g) => vistaCompatta(m, g)) : vistaGiorno(m, giorno.n, segni),
    cucina.length ? h('div', { class: 'scheda' }, h('h2', {}, 'Cucina una volta sola'), cucina.map(c => h('p', {}, cottura(c)))) : null,
    h('p', { class: 'tenue' }, 'In caso di allergia controlla sempre le etichette: l\'app non può conoscere tutti gli ingredienti dei prodotti.'),
    gestisce() ? h('div', { class: 'azioni' }, bottone('Proponi un altro menu', () => { if (confirm('Sostituire il menu di questa settimana? Le scelte fatte a mano si perdono.')) crea(m.seme + 1); })) : null,
  ];
}
const proposteDi = m => stato.persone.flatMap(p => m.giorni.flatMap((d, g) => (d[p.id]?.voci || []).map((v, indice) => ({ g, persona: p.id, indice, v })))).filter(x => fuoriPiano(x.v) && !saltato(stato, settimana, x.g, x.v.pasto, x.persona));
function vaiGiorno(n) { giorno = { n, tutti: false }; disegna(); scrollTo(0, 0); }
/** Striscia dei giorni. Pallino: piatto adattato; barra rossa: qualcosa da sistemare. */
function strisciaGiorni() {
  const m = scheda === 'menu' && stato.menu[settimana]; if (!m || (!stato.piani.length && gestisce())) return [];
  const gravi = new Set(verifica(stato, settimana, m).filter(a => a.grave && !a.rimedio).flatMap(a => a.posti.map(x => x.g))), adattati = new Set(proposteDi(m).map(x => x.g));
  return GIORNI.map((nome, g) => {
    const data = aggiungiGiorni(settimana, g), nota = gravi.has(g) ? ', da sistemare' : adattati.has(g) ? ', piatti adattati' : '';
    return h('button', { type: 'button', class: [data === oggi() && 'oggi', nota && 'segnato', gravi.has(g) && 'grave'].filter(Boolean).join(' '), 'aria-current': !giorno.tutti && g === giorno.n ? 'date' : null, 'aria-label': `${nome} ${dataBreve(data)}${data === oggi() ? ', oggi' : ''}${nota}`, onclick: () => vaiGiorno(g) }, nome.slice(0, 3), h('b', {}, String(Number(data.slice(8)))));
  });
}
const eventiDelGiorno = g => stato.eventi.filter(e => e.data === aggiungiGiorni(settimana, g) && !e.rapido).map(e => h('span', { class: 'tenue' }, 'Evento: ' + e.nome));
/** Calorie di una persona in un pasto: null se non si possono dire (anche pasto libero, o fuori casa senza un ordine), undefined se quel pasto non c'e'. */
function calorieDi(m, g, pasto, p) {
  const voci = (m.giorni[g]?.[p.id]?.voci || []).filter(v => v.pasto === pasto); if (!voci.length) return undefined;
  if (!saltato(stato, settimana, g, pasto, p.id)) return voci.every(v => v.libero) ? null : caloriePasto(voci.map(v => vistaDi(v, p)));
  const ordine = eventoFuori(g, pasto, p.id)?.ordini?.[p.id + '|' + pasto]; return righe(ordine).length ? { kcal: totale(ordine).v[0], parziale: false } : null;
}
/** Una voce per persona, con il nome solo se in casa sono in piu' di uno. */
const rigaCalorie = (classe, di) => { const t = stato.persone.filter(calorieVisibili).map(p => [p, di(p)]).filter(([, c]) => c).map(([p, c]) => h('span', {}, `${stato.persone.length > 1 ? p.nome + ': ' : ''}${testoCalorie(c)}`)); return t.length ? h('span', { class: 'calorie ' + classe }, t) : null; };
const caloriePastoRiga = (m, g, pasto) => rigaCalorie('', p => calorieDi(m, g, pasto, p));
const calorieGiorno = (m, g) => rigaCalorie('totale', p => sommaCalorie(PASTI.map(x => calorieDi(m, g, x, p)).filter(x => x !== undefined)));
/** Spiega i numeri e che cosa non contano. */
function notaCalorie(m, g) {
  const visibili = stato.persone.filter(calorieVisibili), senzaAnno = stato.persone.filter(p => !p.riservato && etaDi(p) == null && puoPiatti(p.id)), fuori = visibili.filter(p => PASTI.some(x => calorieDi(m, g, x, p) === null && (saltato(stato, settimana, g, x, p.id) || m.giorni[g][p.id].voci.some(v => v.pasto === x && v.libero))));
  const t = [visibili.length ? 'Calorie approssimate, da valori medi per alimenti crudi. "Almeno" vuol dire che di qualche alimento manca il dato o la quantità.' : null, fuori.length ? 'I pasti liberi e quelli fuori casa senza un ordine non sono contati.' : null, senzaAnno.length ? `Per vedere le calorie di ${senzaAnno.map(p => p.nome).join(' e ')} serve l'anno di nascita, in Persone > Modifica.` : null].filter(Boolean);
  return t.length ? h('p', { class: 'tenue' }, t.join(' ')) : null;
}
function vistaGiorno(m, g, segni) {
  const data = aggiungiGiorni(settimana, g), pasti = PASTI.map(pasto => vistaPasto(m, g, pasto, segni)).filter(Boolean);
  return h('section', { class: 'giorno', id: 'giorno' + g }, h('div', { class: 'testa' }, h('h2', {}, `${GIORNI[g]} ${dataBreve(data)}`, data === oggi() ? h('span', { class: 'pillola' }, 'Oggi') : null), bottone('Tutta la settimana', () => { giorno = { ...giorno, tutti: true }; disegna(); scrollTo(0, 0); }, 'leggero')),
    calorieGiorno(m, g), eventiDelGiorno(g), pasti.length ? [pasti, notaCalorie(m, g)] : h('p', { class: 'scheda' }, 'Il piano non prevede pasti per questo giorno.'));
}
/** Nella vista della settimana bastano i nomi, senza numero dell'opzione e precisazioni fra parentesi. */
const breve = t => { const s = t.replace(/^opzione\s*\d+\s*:\s*/i, '').replace(/\s*\([^)]*\)/g, '') || t; return s[0].toUpperCase() + s.slice(1); };
function vistaCompatta(m, g) {
  const data = aggiungiGiorni(settimana, g);
  return h('button', { type: 'button', class: 'scheda compatto' + (data === oggi() ? ' oggi' : ''), onclick: () => vaiGiorno(g) }, h('b', {}, `${GIORNI[g]} ${dataBreve(data)}`), calorieGiorno(m, g), eventiDelGiorno(g), PASTI.map(pasto => {
    const { piatti, fuori } = piattiDi(m, g, pasto), nomi = [...fuori.map(x => `${x.p.nome} fuori`), ...gruppiDi(m, g, pasto, piatti).flatMap((x, _, tutti) => (x.nome && tutti.length > 1 ? `${[...x.persone].join(', ')}: ${x.nome}` : x.nome) ?? x.piatti.map(y => (y.v.scoperto ? 'da scegliere' : breve(titolo(y.v)))))];
    return nomi.length ? h('span', { class: 'pasto' }, h('span', { class: 'tenue' }, NOMI_PASTI[pasto]), h('span', {}, nomi.join(', '))) : null;
  }));
}
/** Piatti di un pasto: chi mangia la stessa cosa sta insieme, chi e' fuori sta a parte. */
function piattiDi(m, g, pasto) {
  const piatti = new Map(), fuori = [];
  for (const p of stato.persone) {
    const voci = m.giorni[g]?.[p.id]?.voci || [];
    if (!voci.some(v => v.pasto === pasto)) continue;
    if (saltato(stato, settimana, g, pasto, p.id)) { fuori.push({ p, voci: voci.filter(v => v.pasto === pasto) }); continue; }
    voci.forEach((v, i) => {
      if (v.pasto !== pasto) return;
      const k = v.scoperto ? `scoperto ${p.id} ${i}` : v.nome + '|' + v.ingredienti.map(x => x.alimento).sort().join('|');
      if (!piatti.has(k)) piatti.set(k, { v, chi: [] });
      piatti.get(k).chi.push({ p, i, v });
    });
  }
  return { piatti: [...piatti.values()], fuori };
}
/** Chi ha lo stesso piatto composto sta insieme; i pasti senza un nome unico restano come elenco di voci. */
function gruppiDi(m, g, pasto, piatti) {
  const gruppi = new Map();
  for (const { chi } of piatti) for (const c of chi) {
    const nome = piattoDi(m, g, pasto, c.p.id); if (!gruppi.has(nome)) gruppi.set(nome, { nome, persone: new Set(), piatti: [] });
    const gr = gruppi.get(nome), gia = gr.piatti.find(x => x.chi0 === chi); gr.persone.add(c.p.nome);
    if (gia) gia.chi.push(c); else gr.piatti.push({ chi0: chi, v: c.v, chi: [c] });
  }
  for (const gr of gruppi.values()) gr.piatti.sort((a, b) => a.chi[0].i - b.chi[0].i); // nell'ordine del piano: primo, secondo, contorno
  return [...gruppi.values()];
}
function vistaPasto(m, g, pasto, segni) {
  const { piatti, fuori } = piattiDi(m, g, pasto);
  if (!piatti.length && !fuori.length) return null;
  const di = (nomi, testo, uno) => (stato.persone.length > 1 && !uno ? h('span', { class: 'di' }, nomi.join(', ') + (testo ? ': ' : '')) : null), segniDi = c => segni.get(`${g}|${c.p.id}|${c.i}`) || [];
  // Stesse quantita' e niente da segnalare: una riga sola per piu' persone.
  const unite = chi => { const r = []; for (const c of chi) { const testo = c.v.scoperto ? 'il piano prevede solo piatti con ' + c.v.motivi.join(', ') : sotto(vistaDi(c.v, c.p)), sola = 'differenza' in c.v || c.v.scoperto || segniDi(c).length > 0, uguale = !sola && r.find(x => !x.sola && x.testo === testo); if (uguale) uguale.nomi.push(c.p.nome); else r.push({ c, testo, sola, nomi: [c.p.nome] }); } return r; };
  return h('div', { class: 'scheda' }, h('div', { class: 'testa' }, h('h3', {}, NOMI_PASTI[pasto]), pasto === 'pranzo' && g < 5 && piatti.length ? bottone("Pranzo da McDonald's", () => finestraRapida(g), 'leggero') : null), caloriePastoRiga(m, g, pasto),
    fuori.map(({ p, voci }) => {
      const e = eventoFuori(g, pasto, p.id), ordine = e.ordini?.[p.id + '|' + pasto], r = righe(ordine);
      return h('button', { type: 'button', class: 'piatto', onclick: () => finestraMc(e, p, pasto, voci) }, h('b', {}, `Fuori: ${p.nome}`),
        r.length ? [h('span', { class: 'tenue' }, "McDonald's: " + r.map(([x, n]) => (n > 1 ? n + ' ' : '') + x.nome).join(', ')), confrontoMc(ordine, voci.map(v => perValori(v, p)))] : h('span', { class: 'tenue' }, "Vai da McDonald's? Tocca per scegliere cosa mangi"));
    }),
    gruppiDi(m, g, pasto, piatti).map(gr => h('div', gr.nome ? { class: 'composto' } : {}, gr.nome ? h('h4', {}, gr.nome, stato.persone.length > 1 ? h('span', { class: 'tenue' }, [...gr.persone].join(', ')) : null) : null, gr.piatti.map(({ v, chi }) => h('button', { type: 'button', class: 'piatto', onclick: () => finestraPiatto(m, g, chi) },
      h('b', {}, v.scoperto ? 'Da scegliere' : titolo(v)), etichetta(v),
      unite(chi).map(({ c, testo, nomi }) => [testo || (stato.persone.length > 1 && gr.persone.size !== 1) ? h('span', { class: 'tenue' }, di(nomi, testo, gr.nome && gr.persone.size === 1), testo) : null, confronto(c.v), segniDi(c).map(a => h('span', { class: 'segno' + (a.grave && !a.rimedio ? ' grave' : '') }, `${a.rimedio ? 'Suggerimento' : a.grave ? 'Da sistemare' : 'Da sapere'}: ${a.segno}`))]))))));
}
const eventoFuori = (g, pasto, id) => eventiDi(stato, settimana, g, pasto, id).find(e => e.tipo === 'fuori');
const testoValori = v => `${v[0]} kcal, proteine ${v[1]} g, carboidrati ${v[2]} g, grassi ${v[3]} g`;
function confrontoMc(ordine, voci) {
  const t = totale(ordine), p = previsto(voci);
  return [h('span', {}, `Totale: ${testoValori(t.v)}, sale ${String(t.sale).replace('.', ',')} g`),
    h('span', { class: 'tenue' }, `Pasto del piano: ${testoValori(p.v)}${p.mancano.length ? ` (dato parziale, mancano: ${[...new Set(p.mancano)].join(', ')})` : ''}`),
    p.mancano.length ? null : h('span', { class: rilevante(t.v.map((x, i) => x - p.v[i])) ? 'rilevante' : 'tenue' }, testoDifferenza(t.v.map((x, i) => x - p.v[i])))];
}
/** Pranzo da McDonald's con un tocco. Il resto della settimana non cambia: la spesa toglie da sola i pasti saltati. */
function finestraRapida(g) {
  const m = stato.menu[settimana], libero = (d, p) => !saltato(stato, settimana, d, 'pranzo', p.id) && (m.giorni[d]?.[p.id]?.voci || []).some(v => v.pasto === 'pranzo');
  const persone = stato.persone.filter(p => libero(g, p)), chi = spunte('Chi', persone.map(p => [p.id, p.nome]), persone.length === 1 ? [persone[0].id] : []);
  const giorni = spunte('Quando', GIORNI.slice(0, 5).map((n, d) => [String(d), n.slice(0, 3)]), [String(g)]);
  const scegli = x => {
    const presenti = persone.filter(p => lette(chi).includes(p.id)), quando = lette(giorni).map(Number);
    if (!presenti.length || !quando.length) return messaggio(presenti.length ? 'Scegli almeno un giorno' : 'Scegli chi va da McDonald\'s');
    for (const d of quando) for (const p of presenti) if (libero(d, p))
      stato.eventi.push({ id: nuovoId(), nome: "McDonald's", data: aggiungiGiorni(settimana, d), tipo: 'fuori', pasti: ['pranzo'], persone: [p.id], ospiti: 0, comprare: [], rapido: true, ordini: { [p.id + '|pranzo']: { ...x.ordine } } });
    chiudi(); registra();
  };
  apri(h('h2', {}, "Pranzo da McDonald's" + (persone.length === 1 && stato.persone.length > 1 ? ': ' + persone[0].nome : '')), persone.length > 1 ? chi : null, giorni,
    persone.some(p => p.allergeni.length || daVerificare(p).length) ? h('div', { class: 'avviso grave' }, 'Allergeni non verificati: prima di ordinare controlla la tabella ufficiale e chiedi al ristorante.') : null,
    MENU_RAPIDI.map(x => { const t = totale(x.ordine); return h('button', { type: 'button', class: 'piatto', onclick: () => scegli(x) }, h('b', {}, x.nome), h('span', { class: 'tenue' }, `${testoValori(t.v)}, sale ${String(t.sale).replace('.', ',')} g`)); }),
    h('p', {}, h('a', { href: ALLERGENI_MC, target: '_blank', rel: 'noopener noreferrer' }, 'Tabella ufficiale degli allergeni')),
    h('p', { class: 'tenue' }, 'Tocca un menu per confermare.' + (persone.length > 1 ? ' Se prendete menu diversi, scegli una persona alla volta.' : '') + ' Poi puoi cambiare i prodotti toccando "Fuori" nel giorno.'), h('div', { class: 'azioni' }, annulla()));
}
function finestraMc(ev, p, pasto, voci) {
  const k = p.id + '|' + pasto, ordine = { ...(ev.ordini?.[k] || {}) }, somma = h('div', { class: 'piatto', 'aria-live': 'polite' }), altre = daVerificare(p);
  const aggiorna = () => somma.replaceChildren(...confrontoMc(ordine, voci.map(v => perValori(v, p))).filter(Boolean));
  const riga = x => {
    const no = nonAdatto(x, p), vietato = no?.length > 0, conta = h('span', { class: 'qta' }, String(ordine[x.id] || 0));
    if (vietato) delete ordine[x.id];
    const passo = (segno, n) => { const b = bottone(segno, () => { const q = Math.max(0, Math.min(20, (ordine[x.id] || 0) + n)); if (q) ordine[x.id] = q; else delete ordine[x.id]; conta.textContent = q; aggiorna(); }); b.setAttribute('aria-label', `${n > 0 ? 'Aggiungi' : 'Togli'} ${x.nome}`); b.disabled = vietato; return b; };
    return h('div', { class: 'riga prodotto' }, h('span', { class: 'nome' }, x.nome, h('span', { class: 'tenue' }, testoValori(x.v.map(Math.round))), vietato ? h('span', { class: 'rilevante' }, 'Non adatto: ' + no.join(', ')) : no === null ? h('span', { class: 'rilevante' }, 'Allergeni non verificati') : null, h('a', { href: x.pagina, target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Scheda ufficiale di ' + x.nome }, 'Scheda ufficiale')), passo('-', -1), conta, passo('+', 1));
  };
  aggiorna();
  apri(h('h2', {}, `McDonald's: ${p.nome}, ${NOMI_PASTI[pasto].toLowerCase()}`), p.allergeni.length || altre.length ? h('div', { class: 'avviso grave' }, 'L\'app non conosce gli allergeni di questi prodotti. Prima di ordinare apri la scheda ufficiale e chiedi al ristorante, anche per le possibili contaminazioni' + (altre.length ? `. Questi alimenti non sono tra gli allergeni dichiarati, verificali a parte: ${altre.join(', ')}` : '') + '.') : null, h('div', { class: 'scheda' }, somma),
    h('p', {}, h('a', { href: ALLERGENI_MC, target: '_blank', rel: 'noopener noreferrer' }, 'Tabella ufficiale degli allergeni')),
    [...new Set(PRODOTTI.map(x => x.cat))].map((c, i) => h('details', { open: i === 0 }, h('summary', {}, c), PRODOTTI.filter(x => x.cat === c).map(riga))),
    h('p', { class: 'tenue' }, `${FONTE_MC} Ricette e valori possono cambiare. L'app non modifica gli altri pasti per compensare.`),
    h('div', { class: 'azioni' }, bottone('Salva', () => { const o = { ...(ev.ordini || {}) }; if (Object.keys(ordine).length) o[k] = ordine; else delete o[k]; if (Object.keys(o).length) ev.ordini = o; else delete ev.ordini; chiudi(); registra(); }, 'primario'), ev.rapido ? bottone('Torna al piatto del piano', () => { stato.eventi = stato.eventi.filter(e => e !== ev); chiudi(); registra(); }) : null, annulla()));
}
/** Valori di una scelta e, sotto, quanto cambia rispetto a quella attuale. */
function valoriDi(a, v) {
  const t = previsto([a]), d = v && differenza(v.ingredienti, a.ingredienti), segno = x => (x > 0 ? '+' : '') + x;
  if (t.mancano.length === a.ingredienti.length) return h('span', { class: 'tenue' }, a.ingredienti.every(i => i.qta == null) ? 'Valori non disponibili: il piano non indica la quantità' : 'Valori non disponibili' + manca(a));
  return [h('span', { class: 'valori' }, [['kcal', ''], ['proteine', ' g'], ['carboidr.', ' g'], ['grassi', ' g']].map(([n, u], i) => h('span', {}, h('span', { class: 'etich' }, n), h('b', {}, t.v[i] + u), d ? h('span', { class: 'piu' }, segno(d[i])) : null))),
  a.ingredienti.some(i => i.stimata) ? h('span', { class: 'tenue' }, 'Valori su una quantità indicativa: il piano non la scrive') : null,
  t.mancano.length && t.mancano.length < a.ingredienti.length ? h('span', { class: 'tenue' }, 'Dato parziale' + manca(a)) : null,
  !v ? null : d ? h('span', { class: rilevante(d) ? 'rilevante' : 'tenue' }, rilevante(d) ? 'Differenza rilevante rispetto alla scelta attuale' : 'In più o in meno rispetto alla scelta attuale') : h('span', { class: 'tenue' }, testoDifferenza(null) + manca(v, a))];
}
function finestraPiatto(m, g, tutti) {
  const miei = tutti.filter(c => puoPiatti(c.p.id)), chi = miei.filter(c => stessoPiano(stato, settimana, m, c.p.id));
  if (!chi.length) return messaggio(miei.length ? 'Prima va rigenerato il menu: il piano è cambiato' : `Lo può cambiare solo ${tutti.map(c => c.p.nome).join(' o ')} o chi gestisce la casa`);
  apri(h('h2', {}, `Cambia: ${GIORNI[g].toLowerCase()}, ${NOMI_PASTI[chi[0].v.pasto].toLowerCase()}`), chi.map(({ p, i, v }) => {
    const ora = JSON.stringify(v), visti = new Set([ora]);
    const alt = [v, ...alternative(stato, m, g, p.id, i).filter(a => { const k = JSON.stringify(a); return !visti.has(k) && visti.add(k); })].filter(a => !a.scoperto);
    const resto = m.giorni[g][p.id].voci.filter((x, n) => n !== i && x.pasto === v.pasto), bene = a => { const n = v.pasto === 'pranzo' || v.pasto === 'cena' ? conIlResto(a, resto) : 0; return n ? h('span', { class: n > 0 ? 'bene' : 'tenue' }, n > 0 ? 'Sta bene con il resto del pasto' : 'Abbinamento insolito con il resto del pasto') : null; };
    const riga = a => h('button', { type: 'button', class: 'piatto' + (a === v ? ' attuale' : ''), disabled: a === v, onclick: () => { m.giorni[g][p.id].voci[i] = a; chiudi(); registra(); messaggio('Piatto cambiato: ' + titolo(a)); } },
      h('b', {}, titolo(a) + (a === v ? ' (scelta attuale)' : '')), a === v ? daScelta(a) : bene(a), etichetta(a), sotto(vistaDi(a, p)) ? h('span', { class: 'tenue' }, sotto(vistaDi(a, p))) : null, a.libero ? null : valoriDi(perValori(a, p), a === v || v.scoperto || v.libero ? null : perValori(v, p)), confronto(a));
    return h('section', { class: 'scheda' }, stato.persone.length > 1 ? h('h2', {}, p.nome) : null, alt.length < 2 ? h('p', { class: 'tenue' }, 'Il piano non prevede alternative compatibili per questo pasto.') : null,
      alt.slice(0, 10).map(riga), alt.length > 10 ? h('details', {}, h('summary', {}, `Altre ${alt.length - 10} scelte`), alt.slice(10).map(riga)) : null);
  }), h('p', { class: 'tenue' }, `Confronti calcolati su valori medi, per alimenti crudi o secchi. Fonte: ${FONTE}. Le singole marche possono differire. Le proposte non sostituiscono il parere di chi ha scritto il piano.`), h('div', { class: 'azioni' }, annulla()));
}

// ---------- Spesa ----------
const titoloLista = l => (l.tipo === 'scorta' ? 'Scorte del mese' : l.tipo === 'freschi' ? `Freschi ${GIORNI[l.dal].toLowerCase()}${l.al > l.dal ? ' - ' + GIORNI[l.al].toLowerCase() : ''}` : 'Spesa della settimana');
function vistaSpesa() {
  const m = stato.menu[settimana], segni = (stato.spuntati[settimana] ||= {});
  const giaPresa = (l, v) => (l.tipo === 'scorta' ? stato.scorte[v.k] === true : presa(v, segni[l.id + '|' + v.k]));
  const riga = (l, v) => {
    const scorta = l.tipo === 'scorta', id = l.id + '|' + v.k, si = giaPresa(l, v);
    return h('div', { class: 'riga' }, h('label', {}, h('input', { type: 'checkbox', checked: si, onchange: e => { const s = scorta ? stato.scorte : segni; if (e.target.checked) s[scorta ? v.k : id] = scorta ? true : { ...v.q }; else delete s[scorta ? v.k : id]; registra(); } }),
      h('span', { class: 'nome' + (si ? ' presa' : '') }, v.nome), h('span', { class: 'qta' }, v.evento ? '' : quantita(v, scorta))),
      v.evento ? null : h('button', { type: 'button', 'aria-label': `Sposta ${v.nome} in un'altra spesa`, onclick: () => finestraSposta(l, v) }, icona(puntini)));
  };
  const nuovo = h('input', { 'aria-label': 'Altro da comprare', placeholder: 'Altro da comprare' });
  const giorni = spunte('Giorni in cui compri i freschi', GIORNI.map((n, i) => [String(i), n.slice(0, 3)]), stato.giorniFreschi.map(String));
  giorni.addEventListener('change', () => { stato.giorniFreschi = lette(giorni).map(Number); registra(); });
  const liste = m ? calcolaSpesa(stato, settimana, m) : [], prese = l => l.voci.filter(v => giaPresa(l, v)).length, prima = liste.find(l => prese(l) < l.voci.length), quando = l => l.tipo === 'freschi' && aggiungiGiorni(settimana, l.dal);
  return [
    m ? null : h('div', { class: 'scheda' }, h('p', {}, gestisce() ? 'Crea prima il menu della settimana: le liste si compilano da sole.' : 'Il menu di questa settimana non c\'è ancora: quando è pronto, le liste si compilano da sole.'), gestisce() && stato.piani.some(p => p.menu.length) ? h('div', { class: 'azioni' }, bottone('Crea il menu', () => crea(1), 'primario')) : null),
    m && vecchio(m) ? avvisoVecchio(m) : null,
    liste.map(l => richiudibile(settimana + l.id, 'scheda lista', l === prima || quando(l) === oggi(), h('summary', {}, h('h2', {}, titoloLista(l)), h('span', { class: 'tenue' }, [l.tipo === 'freschi' && `Da comprare ${quando(l) === oggi() ? 'oggi' : GIORNI[l.dal].toLowerCase() + ' ' + dataBreve(quando(l))}`, l.voci.length ? (prese(l) === l.voci.length ? 'tutto preso' : `${prese(l)} di ${l.voci.length} presi`) : 'niente da comprare'].filter(Boolean).join(' - ')), l.voci.length ? h('progress', { max: l.voci.length, value: prese(l), 'aria-hidden': 'true' }) : null),
      l.tipo === 'freschi' ? null : h('p', { class: 'tenue' }, l.tipo === 'scorta' ? 'Prodotti a lunga conservazione, da comprare una volta. Quantità stimate per un mese in base a questo menu. La spunta vale anche per le prossime settimane: toglila quando un prodotto finisce.' : 'Prodotti che durano almeno una settimana'),
      l.voci.length ? REPARTI.map(r => { const v = l.voci.filter(x => x.reparto === r); return v.length ? [h('h3', {}, r), v.map(x => riga(l, x))] : null; }) : null,
      l.voci.length ? h('div', { class: 'azioni' }, bottone('Copia la lista', () => copia(`${titoloLista(l)}\n` + (l.voci.filter(v => !giaPresa(l, v)).map(v => `- ${v.nome}${v.evento ? '' : ' ' + quantita(v, l.tipo === 'scorta')}`).join('\n') || 'Tutto preso'))), l.tipo === 'scorta' && l.voci.some(v => giaPresa(l, v)) ? bottone('Ricomincia il mese', () => { if (confirm('Togliere tutte le spunte dalle scorte?')) { stato.scorte = {}; registra(); } }) : null) : null)),
    h('section', { class: 'scheda' }, h('h2', {}, 'Altro'), stato.extra.map(x => h('div', { class: 'riga' }, h('label', {}, h('input', { type: 'checkbox', checked: x.fatto, onchange: e => { x.fatto = e.target.checked; registra(); } }), h('span', { class: 'nome' + (x.fatto ? ' presa' : '') }, x.nome)),
      h('button', { type: 'button', 'aria-label': 'Togli ' + x.nome, onclick: () => { stato.extra = stato.extra.filter(y => y !== x); registra(); } }, 'togli'))),
      h('form', { class: 'azioni aggiungi', onsubmit: e => { e.preventDefault(); const n = nuovo.value.trim(); if (n) { stato.extra.push({ id: nuovoId(), nome: n, fatto: false }); registra(); } } }, nuovo, h('button', {}, 'Aggiungi'))),
    h('section', { class: 'scheda' }, giorni, h('p', { class: 'tenue' }, 'Ogni spesa copre fino alla successiva. Pesce e carne freschi: rispetta le scadenze, o congela.')),
  ];
}

function finestraSposta(l, v) {
  apri(h('h2', {}, 'Quando compri: ' + v.nome), h('div', { class: 'azioni' }, Object.entries(POSTI).map(([k, t]) => { const b = bottone(t, () => { stato.posti[v.k] = k; chiudi(); registra(); }); b.disabled = k === l.tipo; return b; })), annulla());
}

// ---------- Persone e piani ----------
/** Dati della persona e come vengono usati. Ai minorenni non si mostrano calorie. */
const NEGATA = {
  profilo: 'Per proporre porzioni sensate servono sesso, anno di nascita e stile di vita.',
  minorenne: 'Fino a 18 anni il menu lo deve indicare il pediatra, il medico o un nutrizionista: le porzioni per adulti non vanno bene.',
  obiettivo: 'Il menu di base serve solo a mantenere il peso. Per dimagrire, aumentare di peso o rimettersi in forma serve il piano di un professionista.',
  basso: 'Con le misure inserite serve prima il parere di un medico o di un nutrizionista.',
};
function profiloDi(p, piani) {
  if (p.riservato) return h('p', { class: 'tenue' }, 'Piano, misure e obiettivo sono visibili solo a questa persona e a chi gestisce la casa.');
  const k = fabbisogno(p), senza = senzaQuantita(piani), m = stato.menu[settimana], t = k && senza && m && m.giorni[0]?.[p.id] ? taratura(m, p) : null, giovane = minorenne(p), tondo = x => Math.round(x / 50) * 50;
  const dati = [SESSI[p.sesso], etaDi(p) != null && `nascita ${p.nascita}`, ATTIVITA[p.attivita]?.[0].toLowerCase(), OBIETTIVI[p.obiettivo]?.[0].toLowerCase(), conMisure(p) && 'altezza e peso inseriti'].filter(Boolean).join(', ');
  const scarso = t?.media != null && t.media < traguardo(p) * 0.93;
  const diBase = piani.some(x => x.base), negata = diBase && baseNegata(p);
  const righe = [dati && dati + '.',
    !k && senza && !dati ? 'Il piano non indica le quantità: con sesso, anno di nascita e stile di vita (in Modifica) l\'app può proporne di indicative.' : null,
    k && !giovane ? `Fabbisogno ${conMisure(p) ? '' : 'medio '}indicativo: ${tondo(k)} kcal al giorno${senza && traguardo(p) !== k ? `, con l'obiettivo ${tondo(traguardo(p))}` : ''}.` : null,
    k && senza ? `${diBase ? 'Segue un menu di base, non una dieta' : 'Il piano non indica le quantità'}: quelle con "circa" le stima l'app${t?.media != null && !giovane ? `, e il menu arriva a circa ${tondo(t.media)} kcal al giorno` : ''}.` : null,
    k && senza && scarso ? 'Da sole possono non bastare: servono porzioni più abbondanti o qualcosa in più negli spuntini, da concordare con ' + (diBase ? 'un professionista.' : 'chi ha scritto il piano.') : null,
    k && senza && giovane ? 'Sono porzioni di partenza, non un limite: se il piano dice di ascoltare la fame, vale quello.' : null,
    k && senza ? { minorenne: 'L\'obiettivo "dimagrire" non viene applicato ai minorenni. Se il dietologo ha indicato un piccolo calo, scegli "rimettersi in forma".', misure: 'Per applicare "rimettersi in forma" a un minorenne servono altezza e peso.', basso: 'Con queste misure l\'app non riduce le porzioni: parlane con chi segue il piano.' }[riduzioneNegata(p)] : null].filter(Boolean);
  return [righe.length ? h('p', { class: 'tenue' }, righe.join(' ')) : null, negata ? h('p', { class: 'avviso grave' }, h('b', {}, 'Menu di base non adatto. '), NEGATA[negata]) : null];
}
function vistaPersone() {
  return [
    chiSei(),
    stato.persone.map(p => {
      const piani = pianiDi(stato, p), all = [...p.allergeni.map(a => ALLERGENI[a].nome), ...p.altreAllergie], dubbi = sconosciuti([...p.altreAllergie, ...p.nonPiace], piani);
      return h('section', { class: 'scheda' }, h('h2', {}, p.nome),
        h('p', {}, h('b', {}, 'Allergie: '), all.join(', ') || 'nessuna indicata'),
        p.piace.length ? h('p', { class: 'tenue' }, 'Sì: ' + p.piace.join(', ')) : null, p.nonPiace.length ? h('p', { class: 'tenue' }, 'No: ' + p.nonPiace.join(', ')) : null,
        dubbi.length ? h('p', { class: 'avviso' + (dubbi.some(d => p.altreAllergie.includes(d)) ? ' grave' : '') }, `Non riconosco: ${dubbi.join(', ')}. Così non viene escluso nulla: controlla come è scritto e separa gli alimenti con una virgola.`) : null,
        profiloDi(p, piani),
        piani.map(x => h('button', { type: 'button', class: 'piatto', onclick: () => finestraPiano(x) }, h('b', {}, x.nome), h('span', { class: 'tenue' }, x.menu.length ? 'Giorni: ' + (GIORNI.filter((_, g) => p.pianoPerGiorno[g] === x.id).map(g => g.slice(0, 3)).join(', ') || 'nessuno, assegnalo da Modifica') : 'Solo regole, valgono sempre'))),
        sonoIo(p.id) ? h('div', { class: 'riga' }, h('label', {}, h('input', { type: 'checkbox', checked: p.condiviso, onchange: e => { if (e.target.checked) p.condiviso = true; else delete p.condiviso; registra(); } }), h('span', { class: 'voce' }, 'Mostra a tutta la casa il mio piano, le mie misure e il mio obiettivo'))) : null,
        puoPiatti(p.id) ? h('div', { class: 'azioni' }, gestisce() ? bottone('Carica un piano', () => finestraImporta(p), piani.length ? '' : 'primario') : null, gestisce() && !piani.length ? bottone('Non ho un piano', () => finestraBase(p)) : null, bottone('Modifica', () => finestraPersona(p))) : null);
    }),
    inCasa() && gestisce() && !stato.persone.length && locale().persone.length ? h('section', { class: 'scheda' }, h('h2', {}, 'Casa ancora vuota'), h('p', {}, `Su questo telefono ci sono già dati: ${locale().persone.map(p => p.nome).join(', ')}.`), h('div', { class: 'azioni' }, bottone('Caricali nella casa', () => sostituisci(locale(), 'Dati caricati nella casa'), 'primario'))) : null,
    gestisce() ? h('div', { class: 'azioni' }, bottone('Aggiungi una persona', () => finestraPersona(), stato.persone.length ? '' : 'primario'), stato.persone.length || inCasa() ? null : bottone('Prova con un esempio', esempio)) : null,
    sezioneCasa(),
    !gestisce() ? null : h('section', { class: 'scheda' }, h('h2', {}, 'Backup'), h('p', { class: 'tenue' }, (inCasa() ? 'Copia di tutti i dati della casa. ' : 'I dati stanno solo su questo dispositivo. ') + 'Il file contiene dati sanitari: conservalo in un posto privato.'),
      h('div', { class: 'azioni' }, bottone('Scarica backup', scaricaBackup), bottone('Ripristina', () => scegliFile(ripristina)), inCasa() ? null : bottone('Cancella tutto', () => { if (confirm('Cancellare persone, piani, menu e liste da questo dispositivo?')) { stato = vuoto(); registra(); } }, 'pericolo'))),
  ];
}
function finestraPersona(p) {
  const x = p || { nome: '', allergeni: [], altreAllergie: [], piace: [], nonPiace: [], pianoPerGiorno: Array(7).fill(null) };
  const capo = gestisce(), nome = h('input', { value: x.nome, required: true, maxlength: 40, disabled: !capo }), all = spunte('Allergie e intolleranze', Object.entries(ALLERGENI).map(([k, a]) => [k, a.nome]), x.allergeni);
  const altre = h('input', { value: x.altreAllergie.join(', '), placeholder: 'es. kiwi, fragole' }), si = h('input', { value: x.piace.join(', '), placeholder: 'es. riso, salmone' }), no = h('input', { value: x.nonPiace.join(', '), placeholder: 'es. melanzane, legumi' });
  const scegli = (voci, ora) => h('select', {}, h('option', { value: '' }, 'Non indicato'), voci.map(([k, t]) => h('option', { value: k, selected: ora === k }, t)));
  const sesso = scegli(Object.entries(SESSI), x.sesso), nascita = h('input', { type: 'number', inputmode: 'numeric', min: new Date().getFullYear() - 110, max: new Date().getFullYear(), placeholder: 'es. 1985', value: x.nascita ?? '' }), vita = scegli(Object.entries(ATTIVITA).map(([k, [t, , d]]) => [k, `${t} (${d})`]), x.attivita), meta = scegli(Object.entries(OBIETTIVI).map(([k, [t]]) => [k, t]), x.obiettivo);
  const altezza = h('input', { type: 'number', inputmode: 'numeric', min: 80, max: 230, placeholder: 'es. 165', value: x.altezza ?? '' }), peso = h('input', { type: 'number', inputmode: 'decimal', min: 10, max: 300, step: 0.1, placeholder: 'es. 60', value: x.peso ?? '' });
  const base = p && stato.piani.find(q => q.personaId === p.id && q.base), fermo = base && (!x.obiettivo || x.obiettivo === 'mantenere');
  meta.disabled = !capo || fermo; // obiettivo e piano li decide chi gestisce la casa
  const piani = p && capo ? pianiDi(stato, p).filter(q => q.menu.length) : [];
  const giorni = piani.length ? GIORNI.map((g, i) => h('select', { 'aria-label': 'Piano di ' + g }, h('option', { value: '' }, 'Nessun piano'), piani.map(q => h('option', { value: q.id, selected: x.pianoPerGiorno[i] === q.id }, q.nome)))) : [];
  apri(h('form', { onsubmit: e => {
    e.preventDefault(); if (!nome.value.trim()) return;
    const nuovo = { ...x, id: x.id || nuovoId(), nome: nome.value.trim(), allergeni: lette(all), altreAllergie: separa([altre.value]).filter(a => !lette(all).includes(codiceAllergene(a))), piace: separa([si.value]), nonPiace: separa([no.value]), pianoPerGiorno: giorni.length ? giorni.map(s => s.value || null) : x.pianoPerGiorno };
    for (const k of ['sesso', 'nascita', 'attivita', 'obiettivo', 'altezza', 'peso']) delete nuovo[k];
    Object.assign(nuovo, profilo({ sesso: sesso.value, nascita: nascita.value ? Number(nascita.value) : null, attivita: vita.value, obiettivo: meta.value, altezza: Number(altezza.value), peso: Number(peso.value) }));
    if (base && capo && !baseNegata(nuovo)) Object.assign(base, validaPiano(menuBase(nuovo)).piano); // pane e olio dipendono dal fabbisogno
    if (p) stato.persone[stato.persone.indexOf(p)] = nuovo; else stato.persone.push(nuovo);
    chiudi(); registra();
  } }, h('h2', {}, p ? 'Modifica persona' : 'Nuova persona'), campo('Nome o soprannome', nome), all, campo('Altri alimenti da escludere per allergia', altre), campo('Alimenti preferiti', si), campo('Alimenti non graditi', no),
    h('p', { class: 'tenue' }, 'Per allergie e alimenti non graditi l\'app propone sempre alternative, che puoi cambiare.'),
    h('h3', {}, 'Se il piano non scrive le quantità'), h('p', { class: 'tenue' }, `Facoltativi. Servono a proporre quantità indicative, partendo dalle porzioni standard e dal fabbisogno medio. Se il piano scrive le quantità, valgono sempre quelle.`),
    campo('Sesso', sesso), campo('Anno di nascita', nascita), campo('Altezza in cm', altezza), campo('Peso in kg', peso), h('p', { class: 'tenue' }, 'Con altezza e peso il calcolo è più preciso. Se la persona sta crescendo, aggiornali ogni pochi mesi.'), campo('Stile di vita', vita), campo('Obiettivo del piano', meta), fermo && capo ? h('p', { class: 'tenue' }, 'Con il menu di base l\'obiettivo resta mantenere il peso: per cambiarlo serve il piano di un professionista.') : null, capo ? null : h('p', { class: 'tenue' }, 'Nome, obiettivo e piano li cambia chi gestisce la casa.'), h('p', { class: 'tenue' }, `Fonti: ${FONTE_ENERGIA}; ${FONTE_BASALE}; ${FONTE_PORZIONI}.`),
    giorni.length ? [h('h3', {}, 'Quale piano in quale giorno'), giorni.map((s, i) => campo(GIORNI[i], s))] : null,
    h('div', { class: 'azioni' }, h('button', { class: 'primario' }, 'Salva'), annulla(), p && capo ? bottone('Elimina', () => { if (confirm(`Eliminare ${p.nome} e i suoi piani?`)) { stato.persone = stato.persone.filter(q => q !== p); stato.piani = stato.piani.filter(q => q.personaId !== p.id); stato.eventi = stato.eventi.map(e => ({ ...e, persone: e.persone.filter(i => i !== p.id), via: e.persone.length === 1 && e.persone[0] === p.id })).filter(e => !e.via).map(({ via, ...e }) => e); chiudi(); registra(); } }, 'pericolo') : null)));
}
/** Per chi non e' seguito da un professionista. La dichiarazione non viene salvata: e' un dato sulla salute. */
function finestraBase(p) {
  const no = baseNegata(p), ok = h('input', { type: 'checkbox' }), titolo = h('h2', {}, 'Menu di base per ' + p.nome);
  if (no) return apri(titolo, h('p', { class: no === 'profilo' ? '' : 'avviso' }, NEGATA[no]), h('div', { class: 'azioni' }, no === 'profilo' ? bottone('Completa i dati', () => finestraPersona(p), 'primario') : null, annulla()));
  const usa = bottone('Usa il menu di base', () => {
    const id = nuovoId(); stato.piani.push({ ...validaPiano(menuBase(p)).piano, id, personaId: p.id, spostabile: true, base: true });
    p.pianoPerGiorno = Array(7).fill(id); chiudi(); registra(); messaggio('Menu di base aggiunto: ora vai in Menu e crealo');
  }, 'primario');
  usa.disabled = true; ok.addEventListener('change', () => { usa.disabled = !ok.checked; });
  apri(titolo, h('p', {}, h('b', {}, 'Non è una dieta. '), 'Sono pasti comuni con le porzioni e le frequenze che le linee guida CREA consigliano agli adulti sani, regolati sul fabbisogno medio. Allergie e gusti vengono applicati come sempre.'),
    h('p', {}, 'Non va bene per chi ha una malattia, segue una terapia o una dieta prescritta, ha o ha avuto un disturbo alimentare, è in gravidanza o allatta: in questi casi serve un professionista.'),
    h('p', { class: 'tenue' }, `Fonte: ${FONTE_BASE}. Alimenti e abbinamenti li ha scelti l'app. Quando avrai un piano vero, caricandolo prenderà il posto di questo.`),
    h('div', { class: 'riga' }, h('label', {}, ok, `Nessuno di questi casi riguarda ${p.nome}`)), h('div', { class: 'azioni' }, usa, annulla()));
}
function finestraImporta(p, testo = '') {
  const area = h('textarea', { value: testo, 'aria-label': 'Risposta di Claude', placeholder: 'Incolla qui la risposta' }), esito = h('div');
  apri(h('h2', {}, 'Carica un piano per ' + p.nome),
    h('ol', {}, h('li', {}, 'Copia la richiesta.'), h('li', {}, 'In una chat di Claude incollala e allega il PDF o la foto, dopo aver coperto nome e dati anagrafici.'), h('li', {}, 'Scarica il file piano.json che ti prepara e aprilo con "Apri un file". Se ricevi solo testo, copialo tutto e incollalo qui sotto.')),
    h('div', { class: 'azioni' }, bottone('Copia la richiesta', () => navigator.clipboard?.writeText ? navigator.clipboard.writeText(RICHIESTA).then(() => messaggio('Richiesta copiata'), () => { area.value = RICHIESTA; area.select(); messaggio('Copia il testo dal riquadro'); }) : (area.value = RICHIESTA, area.select())), bottone('Apri un file', () => scegliFile(t => { area.value = t; messaggio('File letto: ora premi Controlla'); }))),
    area, esito, h('div', { class: 'azioni' }, bottone('Controlla', () => {
      const { piani, errori } = leggiRisposta(area.value);
      if (errori.length) esito.replaceChildren(h('div', { class: 'avviso grave' }, h('b', {}, 'Non posso ancora caricarlo'), h('ul', {}, errori.slice(0, 15).map(t => h('li', {}, t)))));
      else finestraConferma(p, piani, area.value);
    }, 'primario'), annulla()));
}
const nomeAlimento = (i, base) => `${chiamato(i)} ${quanto(i) || (base === true ? '' : '(quantità non indicata)')}${i.allergeni.length ? ' [' + i.allergeni.join(', ') + ']' : ''}`;
function dettaglioPiano(x) {
  return h('section', { class: 'scheda' }, h('h2', {}, x.nome),
    x.dubbi.length ? h('div', { class: 'avviso grave' }, h('b', {}, 'Punti dubbi segnalati nella lettura'), h('ul', {}, x.dubbi.map(d => h('li', {}, d)))) : null,
    [...GIORNI.map((g, i) => [i, g]), [null, 'Tutti i giorni']].map(([g, nome]) => { const v = x.menu.filter(m => m.giorno === g).sort((a, b) => PASTI.indexOf(a.pasto) - PASTI.indexOf(b.pasto)); return v.length ? [h('h2', {}, nome), v.map(m => [h('h3', {}, NOMI_PASTI[m.pasto] + (m.componente === 'principale' ? '' : ' - ' + m.componente) + (m.opzioni.length > 1 ? ' (una a scelta)' : '')), h('ul', {}, m.opzioni.map(o => h('li', {}, h('b', {}, (o.ingredienti.length === 1 ? comune(o.nome) : o.nome) + (o.libero ? '' : ': ')), o.ingredienti.map(i => nomeAlimento(i, x.base).trim().replace('  ', ' ')).join(', '))))])] : null; }),
    x.scambi.length ? [h('h2', {}, 'Scambi'), x.scambi.map(s => h('p', {}, h('b', {}, s.nome + (s.pasti.length ? ` (${s.pasti.join(', ')})` : '') + ': '), s.alimenti.map(i => nomeAlimento(i)).join(' = ')))] : null,
    x.frequenze.length ? [h('h2', {}, 'Frequenze settimanali'), h('ul', {}, x.frequenze.map(f => h('li', {}, `${f.gruppo}: ${[f.min != null && 'almeno ' + f.min, f.max != null && 'al massimo ' + f.max].filter(Boolean).join(', ')}${f.pasti.length ? ' (' + f.pasti.join(', ') + ')' : ''}`)))] : null,
    x.note.length ? [h('h2', {}, x.base ? 'Note' : 'Note del professionista'), h('ul', {}, x.note.map(n => h('li', {}, n)))] : null);
}
function senzaQuantita(piani) {
  const tutti = piani.flatMap(x => [...x.menu.flatMap(m => m.opzioni.flatMap(o => o.ingredienti)), ...x.scambi.flatMap(s => s.alimenti)]), n = tutti.filter(i => i.qta == null).length;
  return n * 4 > tutti.length ? h('div', { class: 'avviso' }, `${n} alimenti su ${tutti.length} non hanno una quantità. Se il piano non le indica va bene: la spesa conterà le porzioni. Se in Modifica scrivi sesso, anno di nascita e stile di vita, l'app propone quantità indicative.`) : null;
}
function finestraConferma(p, piani, testo) {
  const ok = h('input', { type: 'checkbox' }), sposta = h('input', { type: 'checkbox', checked: true }), salvaBtn = bottone('Salva il piano', () => {
    if (piani.some(x => x.menu.length)) { // il piano di un professionista sostituisce il menu di base
      const via = new Set(stato.piani.filter(x => x.personaId === p.id && x.base).map(x => x.id));
      stato.piani = stato.piani.filter(x => !via.has(x.id)); p.pianoPerGiorno = p.pianoPerGiorno.map(g => (via.has(g) ? null : g));
    }
    for (const x of piani) {
      const id = nuovoId(); stato.piani.push({ ...x, id, personaId: p.id, spostabile: sposta.checked });
      if (x.menu.length) p.pianoPerGiorno = p.pianoPerGiorno.map(g => g || id);
    }
    chiudi(); registra();
    if (pianiDi(stato, p).filter(x => x.menu.length).length > 1) { finestraPersona(p); messaggio('Scegli quale piano usare in ogni giorno'); }
  }, 'primario');
  salvaBtn.disabled = true; ok.addEventListener('change', () => { salvaBtn.disabled = !ok.checked; });
  apri(h('h2', {}, 'Confronta con l\'originale'), h('p', {}, 'La lettura automatica può sbagliare. Controlla quantità, alternative e allergeni. In fondo conferma di averlo fatto: solo allora puoi salvare.'), senzaQuantita(piani), piani.map(dettaglioPiano),
    h('div', { class: 'riga' }, h('label', {}, sposta, 'Le giornate si possono spostare nella settimana')), h('div', { class: 'riga' }, h('label', {}, ok, 'Ho confrontato tutto con il piano originale')),
    h('div', { class: 'azioni' }, salvaBtn, bottone('Correggi il testo', () => finestraImporta(p, testo)), annulla()));
}
function finestraPiano(x) {
  const p = stato.persone.find(q => q.id === x.personaId), sposta = h('input', { type: 'checkbox', checked: x.spostabile, disabled: !gestisce(), onchange: e => { x.spostabile = e.target.checked; registra(); } });
  apri(dettaglioPiano(x), h('div', { class: 'riga' }, h('label', {}, sposta, 'Le giornate si possono spostare nella settimana')), h('div', { class: 'azioni' }, annulla(), !gestisce() ? null : bottone('Elimina il piano', () => {
    if (!confirm(`Eliminare "${x.nome}"?`)) return;
    stato.piani = stato.piani.filter(q => q !== x); p.pianoPerGiorno = p.pianoPerGiorno.map(g => (g === x.id ? null : g)); chiudi(); registra();
  }, 'pericolo')));
}
function esempio() {
  const [a, b] = [nuovoId(), nuovoId()], [pa, pb] = [nuovoId(), nuovoId()];
  const persona = (id, nome, piano) => ({ id, nome, allergeni: [], altreAllergie: [], piace: [], nonPiace: [], pianoPerGiorno: Array(7).fill(piano) });
  stato.persone.push(persona(a, 'Anna (esempio)', pa), persona(b, 'Marco (esempio)', pb));
  stato.piani.push({ ...validaPiano(PIANO_GIORNI).piano, id: pa, personaId: a, spostabile: true }, { ...validaPiano(PIANO_OPZIONI).piano, id: pb, personaId: b, spostabile: true });
  scheda = 'menu'; crea(1);
}

// ---------- Eventi ----------
const TIPI = { fuori: 'Si mangia fuori: pasto tolto', ospiti: 'Ospiti in casa: più porzioni', nota: 'Solo promemoria' };
function vistaEventi() {
  const fine = aggiungiGiorni(settimana, 6), riga = e => h('button', { type: 'button', class: 'piatto', onclick: () => finestraEvento(e) }, h('b', {}, `${dataBreve(e.data)}: ${e.nome}`), h('span', { class: 'tenue' }, [TIPI[e.tipo].split(':')[0], e.pasti.map(p => NOMI_PASTI[p]).join(', '), e.persone.length ? stato.persone.filter(p => e.persone.includes(p.id)).map(p => p.nome).join(', ') : 'tutti'].filter(Boolean).join(' - ')));
  const ord = [...stato.eventi].sort((a, b) => a.data.localeCompare(b.data)), qui = ord.filter(e => e.data >= settimana && e.data <= fine), dopo = ord.filter(e => e.data > fine);
  return [h('section', { class: 'scheda' }, h('h2', {}, 'In questa settimana'), qui.length ? qui.map(riga) : h('p', { class: 'tenue' }, 'Nessun evento.')), dopo.length ? h('section', { class: 'scheda' }, h('h2', {}, 'Più avanti'), dopo.map(riga)) : null, h('div', { class: 'azioni' }, bottone('Aggiungi un evento', () => finestraEvento(), 'primario'))];
}
function finestraEvento(ev) {
  const adesso = oggi(), x = ev || { nome: '', data: adesso >= settimana && adesso <= aggiungiGiorni(settimana, 6) ? adesso : settimana, tipo: 'fuori', pasti: ['cena'], persone: [], ospiti: 2, comprare: [] };
  const nome = h('input', { value: x.nome, required: true, placeholder: 'es. Compleanno di Luca', maxlength: 60 }), data = h('input', { type: 'date', value: x.data, required: true }), tipo = h('select', {}, Object.entries(TIPI).map(([k, t]) => h('option', { value: k, selected: k === x.tipo }, t)));
  const pasti = spunte('Pasti interessati', PASTI.map(p => [p, NOMI_PASTI[p]]), x.pasti), chi = spunte('Chi (nessuna scelta = tutti)', stato.persone.map(p => [p.id, p.nome]), x.persone);
  const ospiti = h('input', { type: 'number', min: 1, max: 50, value: x.ospiti || 2 }), cOspiti = campo('Quanti ospiti (stessa porzione della prima persona in elenco)', ospiti), comprare = h('input', { value: x.comprare.join(', '), placeholder: 'es. torta, candeline' });
  const mostra = () => { cOspiti.hidden = tipo.value !== 'ospiti'; ospiti.disabled = cOspiti.hidden; }; tipo.addEventListener('change', mostra); mostra();
  apri(h('form', { onsubmit: e => {
    e.preventDefault(); if (!nome.value.trim() || !data.value) return;
    if (tipo.value !== 'nota' && !lette(pasti).length) return messaggio('Scegli almeno un pasto');
    const nuovo = { id: x.id || nuovoId(), nome: nome.value.trim(), data: data.value, tipo: tipo.value, pasti: lette(pasti), persone: lette(chi), ospiti: tipo.value === 'ospiti' ? Number(ospiti.value) : 0, comprare: elenco(comprare.value), ...(x.ordini && tipo.value === 'fuori' ? { ordini: x.ordini } : {}), ...(x.rapido && tipo.value === 'fuori' ? { rapido: true } : {}) };
    if (ev) stato.eventi[stato.eventi.indexOf(ev)] = nuovo; else stato.eventi.push(nuovo);
    vaiSettimana(lunediDi(nuovo.data)); chiudi(); registra();
  } }, h('h2', {}, ev ? 'Modifica evento' : 'Nuovo evento'), campo('Cosa', nome), campo('Quando', data), campo('Come cambia il menu', tipo), cOspiti, pasti, stato.persone.length ? chi : null, campo('Da aggiungere alla spesa', comprare),
    h('div', { class: 'azioni' }, h('button', { class: 'primario' }, 'Salva'), annulla(), ev ? bottone('Elimina', () => { stato.eventi = stato.eventi.filter(e => e !== ev); chiudi(); registra(); }, 'pericolo') : null)));
}

// ---------- Backup ----------
function scegliFile(fatto) {
  // Nessun filtro sul tipo: alcuni telefoni non riconoscono i .json e non li lascerebbero scegliere.
  const i = h('input', { type: 'file' });
  i.addEventListener('change', async () => { if (i.files[0]) fatto(await i.files[0].text()); }); i.click();
}
function scaricaBackup() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(stato)], { type: 'application/json' }));
  const a = h('a', { href: url, download: `piano-alimentare-${oggi()}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
}
const locale = () => carica().stato;
async function sostituisci(nuovo, fatto) {
  // La condivisione la decide solo la persona: un backup non la cambia.
  const condivisi = new Set(stato.persone.filter(p => p.condiviso).map(p => p.id));
  for (const p of nuovo.persone) { delete p.condiviso; if (condivisi.has(p.id)) p.condiviso = true; }
  stato = nuovo; if (!rete.casa) { registra(); return messaggio(fatto); }
  stimeCondivise(); const inviati = rete.casa.registra(stato); disegna(); messaggio(navigator.onLine ? 'Invio in corso...' : 'Senza rete: partiranno appena torna');
  if (await inviati) messaggio(fatto);
}
function ripristina(t) {
  let nuovo; try { nuovo = normalizza(JSON.parse(t)); } catch (e) { return messaggio('File non valido: ' + (e instanceof SyntaxError ? 'non è un backup' : e.message)); }
  if (confirm(inCasa() ? 'Sostituire i dati di tutta la casa, per tutti, con quelli del file?' : 'Sostituire tutti i dati di questo dispositivo con quelli del file?')) sostituisci(nuovo, 'Dati ripristinati');
}

// ---------- Cornice ----------
const VISTE = {
  menu: ['Menu', vistaMenu, 'M7 3v6a2 2 0 0 0 4 0V3M9 11v10M17 21V3c-2 1-3 4-3 9h3'], spesa: ['Spesa', vistaSpesa, 'M3 4h2l2.5 11h10L20 7H6M9 20h.01M16 20h.01'],
  persone: ['Persone', vistaPersone, 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-4 3.5-6 8-6s8 2 8 6'], eventi: ['Eventi', vistaEventi, 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4'],
};
const COMANDI = 'button, input, select, summary, a', nomeDi = e => e.tagName + (e.getAttribute('aria-label') || (e.closest('label') || e).textContent);
function disegna() {
  tarature = new Map();
  const [titolo, vista] = VISTE[scheda], y = scrollY, qui = document.activeElement?.closest('#vista, header'), fuoco = qui ? [...qui.querySelectorAll(COMANDI)].indexOf(document.activeElement) : -1, nome = fuoco >= 0 && nomeDi(document.activeElement);
  $('titolo').textContent = titolo;
  const sposta = n => { vaiSettimana(aggiungiGiorni(settimana, n)); disegna(); }, attuale = settimana === lunediDi(oggi()), date = `${dataBreve(settimana)} - ${dataBreve(aggiungiGiorni(settimana, 6))}`;
  $('settimana').replaceChildren(...(scheda === 'persone' ? [] : [h('button', { type: 'button', class: 'freccia', 'aria-label': 'Settimana precedente', onclick: () => sposta(-7) }, '‹'), attuale ? h('span', {}, date) : h('button', { type: 'button', onclick: () => { vaiSettimana(lunediDi(oggi())); disegna(); } }, date, h('small', {}, 'Torna a oggi')), h('button', { type: 'button', class: 'freccia', 'aria-label': 'Settimana successiva', onclick: () => sposta(7) }, '›')]));
  $('giorni').replaceChildren(...(rete.fase === 'carico' ? [] : strisciaGiorni()));
  const carico = rete.fase === 'carico' ? h('section', { class: 'scheda' }, h('h2', {}, 'Apro la casa'), h('p', { class: 'tenue' }, rete.guasto || !navigator.onLine ? 'Serve la connessione a Internet per la prima apertura. Riprova quando torna la rete.' : 'Carico i dati...')) : null, senzaRete = inCasa() && !carico && !navigator.onLine ? h('p', { class: 'avviso' }, 'Sei senza rete. Puoi continuare: le modifiche partiranno appena torna.') : null;
  $('vista').replaceChildren(...[senzaRete, carico || vista()].flat(Infinity).filter(Boolean));
  $('schede').replaceChildren(...Object.entries(VISTE).map(([k, [t, , disegno]]) => h('button', { type: 'button', 'aria-current': k === scheda ? 'page' : null, onclick: () => { scheda = k; disegna(); scrollTo(0, 0); } }, icona(disegno), h('span', {}, t))));
  scrollTo(0, y);
  // Chi usa la tastiera o un lettore dello schermo non perde il punto in cui era.
  if (nome) [...qui.querySelectorAll(COMANDI)].map((e, i) => [Math.abs(i - fuoco), e]).filter(([, e]) => nomeDi(e) === nome).sort((a, b) => a[0] - b[0])[0]?.[1].focus({ preventScroll: true });
}
addEventListener('storage', e => { if (eChiave(e.key) && e.newValue && !inCasa()) { stato = carica().stato; disegna(); } });
avvia({ stato: () => stato, arriva, locale: () => { stato = locale(); disegna(); }, disegna });
if (inCasa()) stato = vuoto();
disegna();
if (errore) messaggio(errore);
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker;
  // Alla prima visita non c'e' ancora un controllo: quello che arriva non e' un aggiornamento.
  if (sw.controller) sw.addEventListener('controllerchange', () => $('novita').replaceChildren(h('div', { class: 'avviso novita' }, h('span', {}, h('b', {}, 'Nuova versione pronta.'), ' I tuoi dati restano.'), bottone('Aggiorna', () => location.reload(), 'primario'))), { once: true });
  sw.register('sw.js').then(r => {
    // Una scheda lasciata aperta non si ricarica da sola: si controlla quando torna in primo piano.
    let ultimo = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - ultimo > 60000) { ultimo = Date.now(); r.update().catch(() => {}); } });
  }).catch(() => {});
}
