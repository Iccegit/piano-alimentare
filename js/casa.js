// Casa condivisa: accesso, inviti e chi puo' fare cosa. I permessi veri li impone firestore.rules: qui si evita solo di mostrare comandi che non funzionerebbero.
import { h, bottone, campo, apri, chiudi, annulla, messaggio, copia, $ } from './elementi.js';
import * as N from './nuvola.js';

const CASA = 'piano-alimentare-casa', INVITO = 'piano-alimentare-invito', AVVISO = 'piano-alimentare-avviso';
/** fase: 'locale' (dati solo su questo telefono), 'carico' (casa in apertura), 'casa'. */
export const rete = { fase: 'locale', utente: undefined, admin: false, case: null, chiuso: false, casa: null };
const RUOLI = { membro: ['Membro', 'Vede il menu, cambia i propri piatti, gusti, allergie e misure, gestisce spesa ed eventi.'], responsabile: ['Responsabile', 'Gestisce tutto: persone, piani, menu e inviti. Vede piano e misure di tutti.'] };
const io = () => rete.casa?.io();
export const inCasa = () => rete.fase !== 'locale';
export const gestisce = () => !inCasa() || !!io()?.capo;
export const sonoIo = id => !!id && io()?.personaId === id;
export const puoPiatti = id => gestisce() || sonoIo(id);

let app, pannello, collegato, fermaCase, uscendo = false;
const leggi = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
/** `app`: { stato(), arriva(), locale(), disegna() }. */
export function avvia(quale) {
  app = quale;
  const a = localStorage.getItem(AVVISO); if (a) { localStorage.removeItem(AVVISO); setTimeout(messaggio, 0, a); }
  const riceve = () => { // il codice sta dopo il "#": non viene inviato a nessun server
    const m = location.hash.match(/^#invito=([\w-]+)\.([\w-]+)$/); if (!m) return;
    localStorage.setItem(INVITO, JSON.stringify({ casa: m[1], codice: m[2] })); history.replaceState(null, '', location.pathname); finestraAccesso();
  };
  if (leggi(CASA)?.id) { rete.fase = 'carico'; collega(false); }
  addEventListener('hashchange', riceve); addEventListener('online', () => app.disegna()); addEventListener('offline', () => app.disegna());
  riceve();
}
const mostra = () => { app.disegna(); if (pannello?.isConnected) pannello.replaceChildren(...contenuto()); };

async function collega(finestra) {
  if (collegato) return collegato;
  collegato = N.carica(finestra); collegato.catch(() => { collegato = null; });
  try { await collegato; } catch { rete.guasto = true; return mostra(); }
  rete.guasto = false;
  N.osservaUtente(u => {
    if (uscendo) return;
    fermaCase?.(); fermaCase = null; rete.utente = u; rete.case = null; const s = leggi(CASA);
    if (!u) { if (inCasa()) { rete.casa?.chiudi(); rete.casa = null; rete.fase = 'locale'; localStorage.removeItem(CASA); messaggio('Accesso scaduto: entra di nuovo dalla sezione Persone'); app.locale(); } return mostra(); }
    if (s?.id && !rete.casa) entraIn(s.id, !!s.admin);
    fermaCase = N.osservaCase(u.uid, r => {
      const cambiato = rete.casa && r.admin !== rete.admin; Object.assign(rete, r);
      if (cambiato) entraIn(leggi(CASA).id, r.admin);
      else if (!rete.casa && !r.admin && r.case.length === 1 && !leggi(INVITO)) { entraIn(r.case[0].id, false); if (pannello?.isConnected) chiudi(); }
      mostra();
    });
  });
}

function entraIn(id, admin) {
  rete.casa?.chiudi(); rete.fase = 'carico'; rete.admin = admin; localStorage.setItem(CASA, JSON.stringify({ id, admin }));
  const uid = rete.utente.uid; let detto;
  rete.casa = N.apriCasa(id, uid, admin, {
    avvisa: () => {
      rete.fase = 'casa'; const nome = rete.casa.nome(); if (!admin && detto !== nome) N.ricordaCasa(uid, id, detto = nome);
      app.arriva(); if (pannello?.isConnected) pannello.replaceChildren(...contenuto());
    },
    errore: tipo => {
      if (tipo === 'rifiutata') return messaggio('Modifica non salvata: non è permessa, oppure i dati sono appena cambiati');
      if (tipo === 'rete') return messaggio('Il servizio non risponde. Riprovo tra un minuto.');
      (admin ? Promise.resolve() : Promise.race([N.scordaCasa(uid, id), new Promise(r => setTimeout(r, 3000))])).then(() => via('Non fai più parte di quella casa: i suoi dati sono stati tolti da questo telefono.'));
    },
  });
  app.disegna();
}
/** Chiude tutto e riparte: le librerie non si possono riusare dopo aver cancellato i dati dal telefono. */
async function via(avviso) {
  uscendo = true; rete.casa?.chiudi(); fermaCase?.(); localStorage.removeItem(CASA); if (avviso) localStorage.setItem(AVVISO, avviso); 
  try { await N.esci(); } finally { location.reload(); }
}
async function esci() {
  if (!confirm('Uscire? I dati della casa vengono tolti da questo telefono, ma restano per gli altri.')) return;
  if (!await N.tuttoInviato() && !confirm('Alcune modifiche non sono ancora state inviate: uscendo si perdono. Uscire lo stesso?')) return;
  via();
}
/** Esegue un comando in rete mostrando un messaggio se non riesce. */
const prova = f => async () => {
  try { return await f(); }
  catch (e) { messaggio({ 'auth/popup-blocked': 'Il browser ha bloccato la finestra di Google: consenti i popup e riprova', 'auth/popup-closed-by-user': 'Accesso annullato', 'auth/cancelled-popup-request': 'Accesso annullato', 'auth/network-request-failed': 'Serve la connessione a Internet', unavailable: 'Serve la connessione a Internet', 'permission-denied': 'Operazione non permessa' }[e.code] || 'Non è riuscito. Riprova tra poco.' + (e.code ? ` (${e.code})` : '')); }
};

// ---------- finestra di accesso ----------
export function finestraAccesso() {
  collega(true); pannello = h('div', {}, contenuto()); apri(pannello, h('div', { class: 'azioni' }, annulla()));
}
function contenuto() {
  const inv = leggi(INVITO), t = (...x) => h('p', {}, ...x), nota = (...x) => h('p', { class: 'tenue' }, ...x), titolo = h('h2', {}, inv ? 'Hai ricevuto un invito' : 'Usare l\'app su più telefoni');
  if (rete.guasto) return [titolo, t('Non riesco a caricare il necessario: controlla la connessione.'), h('div', { class: 'azioni' }, bottone('Riprova', () => { rete.guasto = false; collega(true); mostra(); }, 'primario'))];
  if (rete.utente === undefined) return [titolo, t('Un momento...')];
  if (!rete.utente) return [titolo, t('Menu, spesa ed eventi diventano gli stessi su tutti i telefoni della casa.'), h('div', { class: 'azioni' }, bottone('Accedi con Google', prova(N.accedi), 'primario')),
    nota('I dati della casa, compresi piani, allergie e misure, vengono salvati su Firebase, un servizio di Google, in un archivio che possono leggere solo i membri della casa e l\'amministratore dell\'app. Di Google l\'app usa solo nome e indirizzo dell\'account, per riconoscerti. Chi entra a nome di un minorenne deve avere il consenso di un genitore.')];
  const chi = nota('Accesso con ', rete.utente.email || rete.utente.displayName || 'account Google', '. ', h('button', { type: 'button', class: 'leggero', onclick: inCasa() ? esci : () => via() }, 'Esci'));
  if (inv) return [titolo, t('Entrando vedrai il menu, la spesa e gli eventi della casa di chi ti ha invitato.'), inCasa() ? nota('Ora sei in un\'altra casa: entrando passi a questa.') : app.stato().persone.length ? nota('I dati già presenti su questo telefono restano da parte. Se la casa è ancora vuota e la gestisci tu, potrai caricarli dopo.') : null, chi,
    h('div', { class: 'azioni' }, bottone('Entra nella casa', prova(async () => {
      const no = await N.entra(rete.utente, inv.casa, inv.codice); localStorage.removeItem(INVITO);
      if (no) { messaggio(no); return mostra(); }
      chiudi(); entraIn(inv.casa, rete.admin);
    }), 'primario'), bottone('Ignora l\'invito', () => { localStorage.removeItem(INVITO); mostra(); }))].filter(Boolean);
  if (!rete.case) return [titolo, t('Cerco le tue case...'), chi];
  const nome = h('input', { maxlength: 40, placeholder: 'es. Casa al mare' });
  if (rete.admin) return [titolo, t('Sei l\'amministratore: puoi entrare in ogni casa e crearne di nuove.'), rete.case.map(c => h('button', { type: 'button', class: 'piatto', onclick: () => { chiudi(); entraIn(c.id, true); } }, h('b', {}, c.nome))),
    h('form', { onsubmit: e => { e.preventDefault(); const n = nome.value.trim(); if (n) prova(async () => { const id = await N.creaCasa(n); chiudi(); entraIn(id, true); })(); } }, campo('Nuova casa', nome), h('div', { class: 'azioni' }, h('button', {}, 'Crea la casa'))), chi];
  if (rete.case.length) return [titolo, rete.case.map(c => h('button', { type: 'button', class: 'piatto', onclick: () => { chiudi(); entraIn(c.id, false); } }, h('b', {}, c.nome))), chi];
  return [titolo, t(rete.chiuso ? 'Accesso riuscito, ma l\'archivio è ancora chiuso: le regole di sicurezza non sono state pubblicate nella console Firebase.' : 'Accesso riuscito. Per entrare in una casa apri su questo telefono il link di invito che ti manda chi la gestisce.'),
    h('details', {}, h('summary', {}, 'Sei l\'amministratore dell\'app?'), nota('Nella console Firebase crea il documento "admin" con questo codice come ID:'), h('p', { class: 'codice' }, rete.utente.uid), h('div', { class: 'azioni' }, bottone('Copia il codice', () => copia(rete.utente.uid)), bottone('Riprova', () => location.reload()))), chi];
}

// ---------- sezione nella scheda Persone ----------
export function sezioneCasa() {
  if (!inCasa()) return h('section', { class: 'scheda' }, h('h2', {}, 'Più telefoni'), h('p', { class: 'tenue' }, 'Ora i dati stanno solo su questo telefono. Con un account Google puoi condividere menu e spesa con chi vive con te.'), h('div', { class: 'azioni' }, bottone('Usa su più telefoni', finestraAccesso)));
  const x = io(), persone = app.stato().persone, nomeDi = id => persone.find(p => p.id === id)?.nome || 'da collegare a una persona', membri = rete.casa.membri(), inviti = x.capo ? rete.casa.inviti() : [], mio = x.admin ? 'amministratore' : x.capo ? 'responsabile' : 'membro';
  return h('section', { class: 'scheda' }, h('h2', {}, rete.casa.nome()), h('p', { class: 'tenue' }, `Dati condivisi con la casa. Il tuo accesso: ${mio}.`),
    membri.map(m => h('div', { class: 'riga' }, h('span', { class: 'nome voce' }, m.nome + (m.uid === x.uid ? ' (tu)' : ''), h('span', { class: 'tenue sotto' }, `${nomeDi(m.personaId)}, ${m.ruolo}`)), x.capo && m.uid !== x.uid ? h('button', { type: 'button', 'aria-label': `Togli ${m.nome} dalla casa`, onclick: () => { if (confirm(`Togliere l'accesso a ${m.nome}? Il suo piano e i suoi dati restano nella casa.`)) prova(() => N.togliMembro(leggi(CASA).id, m.uid))(); } }, 'togli') : null)),
    inviti.map(i => h('div', { class: 'riga' }, h('span', { class: 'nome voce' }, i.personaId ? `Invito per ${nomeDi(i.personaId)}` : 'Invito per chi gestirà la casa', h('span', { class: 'tenue sotto' }, `${i.ruolo}, non ancora usato, scade il ${new Date(i.scade).toLocaleDateString('it-IT')}`)), h('button', { type: 'button', 'aria-label': `Annulla l'invito ${i.personaId ? 'per ' + nomeDi(i.personaId) : ''}`.trim(), onclick: () => prova(() => N.annullaInvito(leggi(CASA).id, i.codice))() }, 'annulla'))),
    h('div', { class: 'azioni' }, x.capo ? bottone('Invita', finestraInvito, membri.length ? '' : 'primario') : null, rete.admin || rete.case?.length > 1 ? bottone('Cambia casa', finestraCase) : null, bottone('Esci', esci)));
}
function finestraCase() { pannello = h('div', {}, contenuto()); apri(pannello, h('div', { class: 'azioni' }, annulla())); }
/** Chi e' entrato prima che ci fossero le persone, o dopo un ripristino con altri dati, dice qui chi e'. */
export function chiSei() {
  const x = io(), persone = app.stato().persone, io_ = rete.fase === 'casa' && x.capo && rete.casa.membri().find(m => m.uid === x.uid); if (!io_ || !persone.length || persone.some(p => p.id === io_.personaId)) return null;
  const presi = new Set(rete.casa.membri().map(m => m.personaId));
  return h('section', { class: 'scheda' }, h('h2', {}, 'Quale persona sei?'), h('p', { class: 'tenue' }, 'Serve a riconoscere i tuoi piatti e a farti decidere se mostrare il tuo piano agli altri.'), h('div', { class: 'azioni' }, persone.filter(p => !presi.has(p.id)).map(p => bottone(p.nome, prova(() => N.collegaPersona(leggi(CASA).id, x.uid, p.id))))));
}
async function creaLink(personaId, ruolo, nome) {
  const casa = leggi(CASA).id, link = `${location.origin}${location.pathname}#invito=${casa}.${await N.creaInvito(casa, personaId, ruolo)}`;
  apri(h('h2', {}, 'Invito per ' + nome), h('p', {}, 'Manda questo link solo a questa persona: chi lo apre per primo entra al suo posto. Vale 7 giorni e una volta sola.'), h('p', { class: 'codice' }, link),
    h('div', { class: 'azioni' }, navigator.share ? bottone('Condividi', () => navigator.share({ title: 'Piano alimentare', text: 'Entra nella nostra casa su Piano alimentare', url: link }).catch(() => {}), 'primario') : null, bottone('Copia il link', () => copia(link)), annulla()));
}
function finestraInvito() {
  if (!app.stato().persone.length) return apri(h('h2', {}, 'Invita chi gestirà la casa'), h('p', {}, 'La casa è ancora vuota. Chi inviti entra come responsabile, può caricare i dati che ha già sul suo telefono e poi invitare gli altri.'), h('p', { class: 'tenue' }, RUOLI.responsabile[1]),
    h('div', { class: 'azioni' }, bottone('Crea il link', prova(() => creaLink('', 'responsabile', 'chi gestirà la casa')), 'primario'), annulla()));
  const con = new Set(rete.casa.membri().map(m => m.personaId)), persone = [...app.stato().persone].sort((a, b) => con.has(a.id) - con.has(b.id)), chi = h('select', {}, persone.map(p => h('option', { value: p.id }, p.nome + (con.has(p.id) ? ' (ha già un accesso)' : '')))), ruolo = h('select', { onchange: () => { spiega.textContent = RUOLI[ruolo.value][1]; } }, Object.entries(RUOLI).map(([k, [t]]) => h('option', { value: k }, t))), spiega = h('p', { class: 'tenue' }, RUOLI.membro[1]);
  apri(h('form', { onsubmit: e => {
    e.preventDefault(); const p = persone.find(y => y.id === chi.value), r = ruolo.value;
    prova(() => creaLink(p.id, r, p.nome))();
  } }, h('h2', {}, 'Invita una persona'), campo('Chi', chi), campo('Accesso', ruolo), spiega, h('p', { class: 'tenue' }, 'Piano, misure e obiettivo di ciascuno li vedono la persona stessa e i responsabili. Allergie, gusti e menu li vede tutta la casa.'), h('div', { class: 'azioni' }, h('button', { class: 'primario' }, 'Crea il link'), annulla())));
}
