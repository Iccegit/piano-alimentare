// Solo per test/casa.cjs: prende il posto di firebase-auth.js. L'utente e' quello scritto in localStorage dalla prova; i gettoni non firmati li accetta solo l'emulatore.
import { _registerComponent, _getProvider } from './firebase-app.js';
const b64 = x => btoa(unescape(encodeURIComponent(JSON.stringify(x)))).replaceAll('=', '').replaceAll('+', '-').replaceAll('/', '_'), ora = () => localStorage.getItem('prova-dentro');
let utente = null; const ascolta = new Set(), gettoni = new Set();
const gettone = u => u && `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: u, user_id: u, aud: 'demo-piano', iss: 'https://securetoken.google.com/demo-piano', iat: 1, exp: 4102444800, firebase: { sign_in_provider: 'google.com', identities: {} } })}.`;
function metti(u) { utente = u ? { uid: u, displayName: u[0].toUpperCase() + u.slice(1), email: u + '@esempio.it' } : null; if (u) localStorage.setItem('prova-dentro', u); else localStorage.removeItem('prova-dentro'); for (const f of gettoni) f(gettone(u)); for (const f of ascolta) f(utente); }
export const indexedDBLocalPersistence = {}, browserLocalPersistence = {}, browserPopupRedirectResolver = {};
export function initializeAuth(app) {
  const u = ora(); if (u) utente = { uid: u, displayName: u[0].toUpperCase() + u.slice(1), email: u + '@esempio.it' };
  const interno = { addAuthTokenListener: f => { gettoni.add(f); setTimeout(() => f(gettone(utente?.uid))); }, removeAuthTokenListener: f => gettoni.delete(f), getToken: async () => (utente ? { accessToken: gettone(utente.uid) } : null), getUid: () => utente?.uid };
  _registerComponent({ name: 'auth-internal', instanceFactory: () => interno, type: 'PRIVATE', multipleInstances: false, serviceProps: {}, instantiationMode: 'LAZY', onInstanceCreated: null });
  _getProvider(app, 'auth-internal').getImmediate(); return {};
}
export const onAuthStateChanged = (_, f) => { ascolta.add(f); setTimeout(() => f(utente)); return () => ascolta.delete(f); };
export class GoogleAuthProvider { setCustomParameters() {} }
export async function signInWithPopup() { metti(localStorage.getItem('prova-utente')); return { user: utente }; }
export async function signOut() { metti(null); }
