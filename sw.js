// Uso senza rete. VERSIONE la calcola `npm run versione`: cambia quando cambia un file dell'app.
const VERSIONE = '47150ce9ab8d';
const FILE = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icone/icona-192.png', 'icone/icona-512.png', 'js/app.js', 'js/base.js', 'js/calorie.js', 'js/elementi.js', 'js/casa.js', 'js/nuvola.js', 'js/documenti.js', 'js/configurazione.js', 'js/firebase/firebase-app.js', 'js/firebase/firebase-auth.js', 'js/firebase/firebase-firestore.js', 'js/alimenti.js', 'js/gusti.js', 'js/abbinamenti.js', 'js/fabbisogno.js', 'js/tabelle.js', 'js/esempio.js', 'js/formato.js', 'js/motore.js', 'js/sostituti.js', 'js/confronto.js', 'js/nutrienti.js', 'js/fuori.js', 'js/mcdonalds.js', 'js/spesa.js', 'js/stato.js', 'js/testo.js'];
const PREFISSO = 'piano-alimentare-', CACHE = PREFISSO + VERSIONE;
addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILE.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith(PREFISSO) && n !== CACHE).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
