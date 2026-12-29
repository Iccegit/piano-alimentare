// Dialogo con Firebase: accesso con Google, case, inviti e sincronizzazione. Unico file che usa le librerie in js/firebase.
import { CONFIGURAZIONE, EMULATORE } from './configurazione.js';
import { inDocumenti, daDocumenti, differenze, applica } from './documenti.js';
import { aggiungiGiorni, lunediDi } from './motore.js';

let A, F, auth, db;
/** Carica le librerie. `finestra`: prepara anche la finestra di accesso, che contatta Google; a chi e' gia' entrato non serve. */
export async function carica(finestra) {
  if (db) return;
  const [app_, a, f] = await Promise.all([import('./firebase/firebase-app.js'), import('./firebase/firebase-auth.js'), import('./firebase/firebase-firestore.js')]);
  if (db) return;
  const app = app_.initializeApp(CONFIGURAZIONE); A = a; F = f;
  auth = A.initializeAuth(app, { persistence: [A.indexedDBLocalPersistence, A.browserLocalPersistence], ...(finestra ? { popupRedirectResolver: A.browserPopupRedirectResolver } : {}) }); auth.languageCode = 'it';
  // I dati restano anche sul telefono: l'app funziona senza rete e invia le modifiche quando torna.
  db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  if (EMULATORE) F.connectFirestoreEmulator(db, ...EMULATORE);
}
export const osservaUtente = f => A.onAuthStateChanged(auth, f);
export async function accedi() {
  const g = new A.GoogleAuthProvider(); g.setCustomParameters({ prompt: 'select_account' });
  return (await A.signInWithPopup(auth, g, A.browserPopupRedirectResolver)).user;
}
/** Esce e cancella la copia dei dati su questo telefono. */
export async function esci() { await F.terminate(db); await F.clearIndexedDbPersistence(db).catch(() => {}); await A.signOut(auth); }
/** Vero se tutte le modifiche sono arrivate in rete, falso se dopo `ms` ne mancano ancora. */
export const tuttoInviato = (ms = 5000) => Promise.race([F.waitForPendingWrites(db).then(() => true, () => false), new Promise(r => setTimeout(r, ms, false))]);

const rif = (...p) => F.doc(db, ...p);
/** Case in cui si puo' entrare: tutte per l'amministratore, quelle del proprio promemoria per gli altri. */
export function osservaCase(uid, avvisa) {
  let admin = null, mie = null, tutte = null, fermaTutte, negati = 0;
  const dillo = () => { if (admin != null && mie && (!admin || tutte)) avvisa({ admin, case: admin ? tutte : mie, chiuso: negati === 2 }); }; // tutto negato: le regole non sono ancora nella console
  const elenco = m => Object.entries(m || {}).map(([id, nome]) => ({ id, nome: String(nome) })).sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
  const ferma = [
    F.onSnapshot(rif('admin', uid), s => {
      admin = s.exists();
      if (admin) fermaTutte ??= F.onSnapshot(F.collection(db, 'case'), q => { tutte = elenco(Object.fromEntries(q.docs.map(d => [d.id, d.data().nome || 'Casa']))); dillo(); }, () => { tutte = []; dillo(); });
      dillo();
    }, () => { admin = false; negati++; dillo(); }),
    F.onSnapshot(rif('utenti', uid), s => { mie = elenco(s.data()?.case); dillo(); }, () => { mie = []; negati++; dillo(); }),
  ];
  return () => { ferma.forEach(f => f()); fermaTutte?.(); };
}
const casuale = n => { const L = 'abcdefghijkmnpqrstuvwxyz23456789', b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map(x => L[x % 32]).join(''); };
export async function creaCasa(nome) { const id = casuale(20); await F.setDoc(rif('case', id), { nome }); return id; }
export const rinominaCasa = (casa, nome) => F.updateDoc(rif('case', casa), { nome });
export async function creaInvito(casa, personaId, ruolo) {
  const codice = casuale(28); await F.setDoc(rif('case', casa, 'inviti', codice), { ruolo, personaId, usato: '', scade: F.Timestamp.fromMillis(Date.now() + 7 * 864e5) }); return codice;
}
export const annullaInvito = (casa, codice) => F.deleteDoc(rif('case', casa, 'inviti', codice));
/** A quale persona dell'elenco corrisponde un accesso: lo cambia solo chi gestisce la casa. */
export const collegaPersona = (casa, uid, personaId) => F.updateDoc(rif('case', casa, 'membri', uid), { personaId });
export const togliMembro = (casa, uid) => F.deleteDoc(rif('case', casa, 'membri', uid));
/** Entra in una casa. Restituisce null se e' andata, altrimenti il motivo. */
export async function entra(utente, casa, codice) {
  const suo = rif('case', casa, 'membri', utente.uid), inv = rif('case', casa, 'inviti', codice), promemoria = () => F.setDoc(rif('utenti', utente.uid), { case: { [casa]: 'Casa' } }, { merge: true });
  const i = await F.getDocFromServer(inv).then(s => s.data(), () => null);
  if (i?.usato === utente.uid) { await promemoria(); return null; } // riapre un invito gia' usato da lui
  if (!i || i.usato || i.scade.toMillis() < Date.now()) return 'L\'invito non è più valido: è scaduto o è già stato usato. Fattene mandare un altro.';
  const b = F.writeBatch(db); b.set(suo, { ruolo: i.ruolo, personaId: i.personaId, nome: utente.displayName || 'Senza nome', invito: codice }); b.update(inv, { usato: utente.uid });
  try { await b.commit(); } catch (e) {
    if (e.code !== 'permission-denied') throw e;
    return 'Non è stato possibile entrare: con questo account fai già parte della casa.';
  }
  await promemoria(); return null;
}
/** Salva nel promemoria personale il nome vero della casa (prima di entrare non si puo' leggere). */
export const ricordaCasa = (uid, casa, nome) => F.setDoc(rif('utenti', uid), { case: { [casa]: nome } }, { merge: true }).catch(() => {});
export const scordaCasa = (uid, casa) => F.updateDoc(rif('utenti', uid), new F.FieldPath('case', casa), F.deleteField()).catch(() => {});

/** Quante settimane passate si tengono sul telefono. */
const PASSATO = 26;
/**
 * Apre una casa. `avvisa()` a ogni novita': chi la usa chiama poi `prendi()` quando e' pronto a cambiare lo stato a schermo.
 * `errore(tipo)`: 'fuori' se non si puo' piu' leggere la casa, 'rete' se il servizio non risponde, 'rifiutata' se una modifica non e' stata accettata.
 */
export function apriCasa(id, uid, admin, { avvisa, errore }) {
  const gruppi = new Map(), qui = (...p) => F.collection(db, 'case', id, ...p), oggi = new Date(), da = aggiungiGiorni(lunediDi([oggi.getFullYear(), oggi.getMonth() + 1, oggi.getDate()].map(n => String(n).padStart(2, '0')).join('-')), -7 * PASSATO);
  let base = {}, chiusa = false;
  const relativa = r => r.path.split('/').slice(2).join('/');
  function ascolta(nome, query, essenziale) {
    if (gruppi.has(nome)) return;
    const g = { doc: null }; gruppi.set(nome, g);
    const arriva = doc => { if (chiusa || gruppi.get(nome) !== g) return; g.doc = doc; riconcilia(); };
    g.ferma = F.onSnapshot(query, s => arriva(s.docs ? Object.fromEntries(s.docs.map(d => [relativa(d.ref), d.data()])) : s.exists() ? { '': s.data() } : {}), () => {
      if (chiusa || gruppi.get(nome) !== g) return;
      // Una persona ha smesso di mostrare i propri dati: spariscono anche da qui.
      if (essenziale) { chiudi(); errore('fuori'); } else arriva({});
    });
  }
  const pronta = () => gruppi.has('eventi') && [...gruppi.values()].every(g => g.doc);
  const doc = nome => gruppi.get(nome)?.doc || {};
  const io = () => { const m = doc('membri')['membri/' + uid]; return { uid, admin, capo: admin || m?.ruolo === 'responsabile', personaId: m?.personaId || null }; };
  const persone = () => Object.entries(doc('persone')).map(([via, x]) => [via.slice(8), x]);
  const visibile = pid => { const x = io(); return x.capo || x.personaId === pid || doc('persone')['persone/' + pid]?.condiviso === true; };
  /** Accende e spegne gli ascolti secondo ruolo e condivisioni, poi avvisa se c'e' tutto. */
  function riconcilia() {
    if (!gruppi.get('membri').doc || !gruppi.get('persone').doc) return;
    const x = io(), servono = new Set(['casa', 'membri', 'persone', 'menu', 'spesa', 'eventi']), vuole = (nome, query) => { servono.add(nome); ascolta(nome, query()); };
    if (x.capo) { vuole('piani', () => qui('piani')); vuole('inviti', () => F.query(qui('inviti'), F.where('usato', '==', ''))); }
    for (const [pid] of persone()) if (visibile(pid)) {
      vuole('privato:' + pid, () => qui('persone', pid, 'privato'));
      if (!x.capo) vuole('piani:' + pid, () => F.query(qui('piani'), F.where('personaId', '==', pid)));
    }
    for (const [nome, g] of gruppi) if (!servono.has(nome)) { gruppi.delete(nome); g.ferma(); }
    if (pronta()) avvisa();
  }
  const daSpiegare = n => /^(persone|menu|spesa|eventi|piani|privato)/.test(n), tutti = () => Object.assign({}, ...[...gruppi].filter(([n]) => daSpiegare(n)).map(([, g]) => g.doc));
  function parti() {
    ascolta('membri', qui('membri'), true); ascolta('persone', qui('persone'), true); ascolta('casa', rif('case', id), true);
    for (const c of ['menu', 'spesa']) ascolta(c, F.query(qui(c), F.where(F.documentId(), '>=', da)), true); // "casa" viene dopo tutte le date
    ascolta('eventi', F.query(qui('eventi'), F.where('data', '>=', da)), true);
  }
  function chiudi() { chiusa = true; for (const g of gruppi.values()) g.ferma?.(); gruppi.clear(); }
  function riparti() { for (const g of gruppi.values()) g.ferma?.(); gruppi.clear(); parti(); }
  parti();
  return {
    da, chiudi, io,
    nome: () => doc('casa')['']?.nome || 'Casa',
    membri: () => Object.entries(doc('membri')).map(([via, x]) => ({ uid: via.slice(7), ...x })),
    inviti: () => Object.entries(doc('inviti')).map(([via, x]) => ({ codice: via.slice(7), ...x, scade: x.scade?.toMillis() })).filter(x => x.scade > Date.now()),
    /** Stato aggiornato per l'app, null se manca ancora qualche dato. Da qui in poi `registra` calcola le differenze rispetto a questo. */
    prendi() {
      if (chiusa || !pronta()) return null;
      const d = tutti(), s = daDocumenti(d, visibile), n = inDocumenti(s);
      base = Object.fromEntries(Object.entries(n).filter(([via]) => d[via])); return s;
    },
    /** Invia solo cio' che e' cambiato. Senza rete resta in coda sul telefono. Restituisce la conferma del server. */
    registra(stato) {
      const ops = differenze(base, inDocumenti(stato)); if (!ops.length) return Promise.resolve(true);
      base = applica(base, ops);
      for (const [nome, g] of gruppi) if (g.doc && daSpiegare(nome)) { // finche' non arriva la conferma dalle librerie
        const suoi = ops.filter(o => { const [c, pid, sotto] = o.via.split('/'); return nome === (sotto ? 'privato:' + pid : c) || (c === 'piani' && nome === 'piani:' + stato.piani.find(p => p.id === pid)?.personaId); });
        if (suoi.length) g.doc = applica(g.doc, suoi);
      }
      const invii = [];
      for (let i = 0; i < ops.length; i += 400) {
        const b = F.writeBatch(db);
        for (const { via, crea, campi, togli } of ops.slice(i, i + 400)) {
          const r = rif('case', id, ...via.split('/'));
          if (togli) b.delete(r); else if (crea) b.set(r, crea, { merge: true });
          else b.update(r, ...campi.flatMap(([passi, v]) => [new F.FieldPath(...passi), v === undefined ? F.deleteField() : v]));
        }
        invii.push(b.commit());
      }
      return Promise.all(invii).then(() => true, () => { if (!chiusa) { riparti(); errore('rifiutata'); } return false; });
    },
  };
}
