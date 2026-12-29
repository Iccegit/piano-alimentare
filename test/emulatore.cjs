// Emulatore ufficiale di Firestore con le regole vere, senza dipendenze npm. Serve Java; si scarica la prima volta.
const { spawn, execFileSync } = require('node:child_process'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const JAR = 'cloud-firestore-emulator-v1.19.8.jar', DIR = path.join(os.homedir(), '.cache/firebase/emulators'), FILE = path.join(DIR, JAR), PORTA = Number(process.env.PORTA_EMULATORE || 8931), P = 'demo-piano';
const RADICE = `projects/${P}/databases/(default)/documents`, URL_ = `http://127.0.0.1:${PORTA}/v1/${RADICE}`;
const b64 = x => Buffer.from(JSON.stringify(x)).toString('base64url');
const gettone = uid => (uid === 'owner' ? 'owner' : `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: uid, user_id: uid, aud: P, iss: `https://securetoken.google.com/${P}`, iat: 1, exp: 4102444800, firebase: { sign_in_provider: 'google.com', identities: {} } })}.`);
const val = x => (x instanceof Date ? { timestampValue: x.toISOString() } : typeof x === 'string' ? { stringValue: x } : typeof x === 'boolean' ? { booleanValue: x } : typeof x === 'number' ? { doubleValue: x } : Array.isArray(x) ? { arrayValue: { values: x.map(val) } } : { mapValue: { fields: campi(x) } });
const campi = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, val(v)]));
async function chiama(uid, url, corpo, method = corpo ? 'POST' : 'GET') {
  const r = await fetch(url, { method, headers: { 'content-type': 'application/json', ...(uid ? { authorization: 'Bearer ' + gettone(uid) } : {}) }, body: corpo && JSON.stringify(corpo) });
  const t = await r.text(); if (![200, 403, 404].includes(r.status)) throw new Error(`${r.status} ${t.slice(0, 400)}`);
  return r.status !== 403; // 404 = lettura permessa di un documento che non c'e'
}
const scrivi = (doc, dati, soloCampi, esiste) => ({ update: { name: `${RADICE}/${doc}`, fields: campi(dati) }, ...(soloCampi ? { updateMask: { fieldPaths: soloCampi } } : {}), ...(esiste == null ? {} : { currentDocument: { exists: esiste } }) });
const invia = (uid, ...writes) => chiama(uid, `${URL_}:commit`, { writes });
const crea = (uid, doc, dati) => invia(uid, scrivi(doc, dati, null, false)), cambia = (uid, doc, dati) => invia(uid, scrivi(doc, dati, Object.keys(dati), true)), togli = (uid, doc) => invia(uid, { delete: `${RADICE}/${doc}` });
const leggi = (uid, doc) => chiama(uid, `${URL_}/${doc}`), elenca = (uid, dove, col, filtro) => chiama(uid, `${URL_}${dove && "/" + dove}:runQuery`, { structuredQuery: { from: [{ collectionId: col }], ...(filtro ? { where: { fieldFilter: { field: { fieldPath: filtro[0] }, op: 'EQUAL', value: val(filtro[1]) } } } : {}) } });
/** Lo avvia e aspetta che risponda; restituisce come fermarlo. */
async function avvia() {
  if (!fs.existsSync(FILE)) { fs.mkdirSync(DIR, { recursive: true }); execFileSync('curl', ['-sfL', '-o', FILE + '.parte', 'https://storage.googleapis.com/firebase-preview-drop/emulator/' + JAR]); fs.renameSync(FILE + '.parte', FILE); }
  const em = spawn('java', ['-jar', FILE, '--host', '127.0.0.1', '--port', String(PORTA), '--rules', path.join(__dirname, '..', 'firestore.rules'), '--project_id', P], { stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '', finito = false; em.on('exit', () => { finito = true; }); em.stdout.on('data', d => { log += d; }); em.stderr.on('data', d => { log += d; });
  for (let i = 0; ; i++) { try { await fetch(`http://127.0.0.1:${PORTA}/`); break; } catch { if (finito || i > 120) { em.kill(); throw new Error('emulatore non partito\n' + log.slice(-1500)); } await new Promise(r => setTimeout(r, 250)); } }
  return () => em.kill();
}
module.exports = { PORTA, P, scrivi, invia, crea, cambia, togli, leggi, elenca, avvia };
