// Prova delle regole Firestore sull'emulatore ufficiale, senza dipendenze npm. Serve Java; l'emulatore si scarica la prima volta.
const { spawn, execFileSync } = require('node:child_process'), fs = require('node:fs'), path = require('node:path'), os = require('node:os'), assert = require('node:assert/strict');
const JAR = 'cloud-firestore-emulator-v1.19.8.jar', DIR = path.join(os.homedir(), '.cache/firebase/emulators'), FILE = path.join(DIR, JAR), PORTA = 8931, P = 'demo-piano';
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

(async () => {
  if (!fs.existsSync(FILE)) { fs.mkdirSync(DIR, { recursive: true }); execFileSync('curl', ['-sfL', '-o', FILE + '.parte', 'https://storage.googleapis.com/firebase-preview-drop/emulator/' + JAR]); fs.renameSync(FILE + '.parte', FILE); }
  const em = spawn('java', ['-jar', FILE, '--host', '127.0.0.1', '--port', String(PORTA), '--rules', path.join(__dirname, '..', 'firestore.rules'), '--project_id', P], { stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '', finito = false; em.on('exit', () => { finito = true; }); em.stdout.on('data', d => { log += d; }); em.stderr.on('data', d => { log += d; });
  let n = 0; const si = async (che, x) => { n++; assert.equal(await x, true, 'doveva essere permesso: ' + che); }, no = async (che, x) => { n++; assert.equal(await x, false, 'doveva essere negato: ' + che); };
  try {
    for (let i = 0; ; i++) { try { await fetch(`http://127.0.0.1:${PORTA}/`); break; } catch { if (finito || i > 120) throw new Error('emulatore non partito\n' + log.slice(-1500)); await new Promise(r => setTimeout(r, 250)); } }
    const tra = g => new Date(Date.now() + g * 864e5), C = 'case/uno', D = 'case/due', cod = x => x.padEnd(24, 'x');
    // Anna: responsabile della casa uno. Lia: membro, persona "lia". Max: responsabile della casa due. Boss: amministratore. Tizio: nessuna casa.
    await invia('owner', scrivi('admin/boss', { ok: true }), scrivi(C, { nome: 'Uno' }), scrivi(D, { nome: 'Due' }),
      scrivi(`${C}/membri/anna`, { ruolo: 'responsabile', personaId: 'anna', nome: 'Anna' }), scrivi(`${C}/membri/lia`, { ruolo: 'membro', personaId: 'lia', nome: 'Lia' }), scrivi(`${D}/membri/max`, { ruolo: 'responsabile', personaId: 'max', nome: 'Max' }),
      ...['anna', 'lia'].flatMap(p => [scrivi(`${C}/persone/${p}`, { nome: p, allergeni: [], altreAllergie: [], piace: [], nonPiace: [] }), scrivi(`${C}/persone/${p}/privato/fisico`, { peso: 60 }), scrivi(`${C}/persone/${p}/privato/obiettivo`, { obiettivo: 'mantenere' }), scrivi(`${C}/piani/${p}`, { personaId: p, nome: 'Piano' })]),
      scrivi(`${C}/menu/2027-01-04`, { a: 1 }), scrivi(`${C}/spesa/2027-01-04`, { a: 1 }), scrivi(`${C}/eventi/e1`, { nome: 'Cena' }));

    for (const chi of [null, 'tizio', 'max']) for (const d of [C, `${C}/membri/lia`, `${C}/persone/lia`, `${C}/persone/lia/privato/fisico`, `${C}/piani/lia`, `${C}/menu/2027-01-04`, `${C}/spesa/2027-01-04`, `${C}/eventi/e1`]) {
      await no(`${chi} legge ${d}`, leggi(chi, d)); await no(`${chi} scrive ${d}`, cambia(chi, d, { nome: 'x' }));
    }
    await no('elenco delle case', elenca('anna', '', 'case')); await si('admin elenca le case', elenca('boss', '', 'case'));

    for (const d of [C, `${C}/membri/anna`, `${C}/persone/anna`, `${C}/persone/lia/privato/fisico`, `${C}/persone/lia/privato/obiettivo`, `${C}/piani/lia`, `${C}/menu/2027-01-04`]) await si('Lia legge ' + d, leggi('lia', d));
    for (const d of [`${C}/persone/anna/privato/fisico`, `${C}/persone/anna/privato/obiettivo`, `${C}/piani/anna`]) await no('Lia legge ' + d, leggi('lia', d));
    await si('Lia cerca il proprio piano', elenca('lia', C, 'piani', ['personaId', 'lia'])); await no('Lia cerca il piano di Anna', elenca('lia', C, 'piani', ['personaId', 'anna'])); await no('Lia cerca tutti i piani', elenca('lia', C, 'piani'));
    await si('Lia aggiorna il peso', cambia('lia', `${C}/persone/lia/privato/fisico`, { peso: 61 })); await no('Lia cambia il proprio obiettivo', cambia('lia', `${C}/persone/lia/privato/obiettivo`, { obiettivo: 'dimagrire' })); await no('Lia cancella il proprio obiettivo', togli('lia', `${C}/persone/lia/privato/obiettivo`));
    await no('obiettivo nascosto nei dati fisici di un altro nome', crea('lia', `${C}/persone/lia/privato/altro`, { obiettivo: 'dimagrire' }));
    await si('Lia cambia gusti e allergie', cambia('lia', `${C}/persone/lia`, { piace: ['riso'], allergeni: ['uova'] })); await no('Lia cambia il proprio nome o piano dei giorni', cambia('lia', `${C}/persone/lia`, { pianoPerGiorno: ['x'] })); await no('Lia cambia le allergie di Anna', cambia('lia', `${C}/persone/anna`, { allergeni: ['uova'] }));
    await no('Lia modifica il proprio piano', cambia('lia', `${C}/piani/lia`, { nome: 'x' })); await no('Lia carica un piano', crea('lia', `${C}/piani/nuovo`, { personaId: 'lia' })); await no('Lia cancella una persona', togli('lia', `${C}/persone/anna`)); await no('Lia aggiunge una persona', crea('lia', `${C}/persone/zoe`, { nome: 'Zoe' }));
    await si('Lia cambia il menu', cambia('lia', `${C}/menu/2027-01-04`, { a: 2 })); await si('Lia crea un menu', crea('lia', `${C}/menu/2027-01-11`, { a: 1 })); await no('Lia cancella un menu', togli('lia', `${C}/menu/2027-01-11`)); await si('Lia spunta la spesa', cambia('lia', `${C}/spesa/2027-01-04`, { a: 2 })); await si('Lia crea un evento', crea('lia', `${C}/eventi/e2`, { nome: 'Festa' })); await si('Lia toglie un evento', togli('lia', `${C}/eventi/e2`));
    await no('Lia si promuove', cambia('lia', `${C}/membri/lia`, { ruolo: 'responsabile' })); await no('Lia diventa Anna', cambia('lia', `${C}/membri/lia`, { personaId: 'anna' })); await no('Lia toglie Anna', togli('lia', `${C}/membri/anna`)); await no('Lia si nomina admin', crea('lia', 'admin/lia', { ok: true })); await no('Anna si nomina admin', crea('anna', 'admin/anna', { ok: true }));
    await no('Lia invita', crea('lia', `${C}/inviti/${cod('lia')}`, { ruolo: 'membro', personaId: 'lia', scade: tra(2), usato: '' })); await no('Lia rinomina la casa', cambia('lia', C, { nome: 'x' })); await no('Anna cancella la casa', togli('anna', C)); await no('Anna crea una casa', crea('anna', 'case/tre', { nome: 'Tre' }));

    await no('il responsabile decide la condivisione di Lia', cambia('anna', `${C}/persone/lia`, { condiviso: true })); await no('Lia decide la condivisione di Anna', cambia('lia', `${C}/persone/anna`, { condiviso: true })); await no('persona creata gia\' condivisa', crea('anna', `${C}/persone/zoe`, { nome: 'Zoe', condiviso: true }));
    await si('Anna condivide', cambia('anna', `${C}/persone/anna`, { condiviso: true })); await si('ora Lia legge il piano di Anna', leggi('lia', `${C}/piani/anna`)); await si('ora Lia legge le misure di Anna', leggi('lia', `${C}/persone/anna/privato/fisico`)); await no('ma non le modifica', cambia('lia', `${C}/persone/anna/privato/fisico`, { peso: 1 })); await si('Anna ci ripensa', cambia('anna', `${C}/persone/anna`, { condiviso: false })); await no('Lia non legge piu\'', leggi('lia', `${C}/piani/anna`));

    await si('Anna cambia l\'obiettivo di Lia', cambia('anna', `${C}/persone/lia/privato/obiettivo`, { obiettivo: 'forma' })); await si('Anna carica un piano', crea('anna', `${C}/piani/nuovo`, { personaId: 'lia' })); await si('Anna aggiunge una persona', crea('anna', `${C}/persone/zoe`, { nome: 'Zoe' })); await si('Anna toglie una persona', togli('anna', `${C}/persone/zoe`)); await no('Anna legge l\'altra casa', leggi('anna', D)); await no('Anna aggiunge un membro senza invito', crea('anna', `${C}/membri/tizio`, { ruolo: 'membro', personaId: 'zoe', nome: 'T' }));

    // Inviti
    const inv = (x, dati = {}) => ({ ruolo: 'membro', personaId: 'zoe', scade: tra(7), usato: '', ...dati }), entra = (uid, c, codice, dati = {}) => invia(uid, scrivi(`${c}/membri/${uid}`, { ruolo: 'membro', personaId: 'zoe', nome: uid, invito: codice, ...dati }, null, false), scrivi(`${c}/inviti/${codice}`, { usato: uid }, ['usato'], true));
    await si('Anna invita', crea('anna', `${C}/inviti/${cod('a')}`, inv())); await no('codice corto', crea('anna', `${C}/inviti/corto`, inv())); await no('invito senza scadenza vicina', crea('anna', `${C}/inviti/${cod('b')}`, inv(0, { scade: tra(60) }))); await no('invito con ruolo inventato', crea('anna', `${C}/inviti/${cod('c')}`, inv(0, { ruolo: 'admin' }))); await no('Max invita nella casa uno', crea('max', `${C}/inviti/${cod('d')}`, inv())); await no('Lia elenca gli inviti', elenca('lia', C, 'inviti')); await si('Anna elenca gli inviti', elenca('anna', C, 'inviti'));
    await no('entra con ruolo piu\' alto', entra('tizio', C, cod('a'), { ruolo: 'responsabile' })); await no('entra come un\'altra persona', entra('tizio', C, cod('a'), { personaId: 'anna' })); await no('entra senza consumare l\'invito', crea('tizio', `${C}/membri/tizio`, { ruolo: 'membro', personaId: 'zoe', nome: 'T', invito: cod('a') })); await no('consuma l\'invito senza entrare', cambia('tizio', `${C}/inviti/${cod('a')}`, { usato: 'tizio' })); await no('invito inesistente', entra('tizio', C, cod('zz'))); await no('invito dell\'altra casa', entra('tizio', D, cod('a')));
    await si('Tizio entra con l\'invito', entra('tizio', C, cod('a'))); await si('e vede il menu', leggi('tizio', `${C}/menu/2027-01-04`)); await no('ma non il piano di Lia', leggi('tizio', `${C}/piani/lia`)); await no('invito gia\' usato', entra('altro', C, cod('a')));
    await invia('owner', scrivi(`${C}/inviti/${cod('v')}`, inv(0, { scade: tra(-1) }))); await no('invito scaduto', entra('altro', C, cod('v')));
    await si('Anna crea un secondo invito', crea('anna', `${C}/inviti/${cod('r')}`, inv(0, { ruolo: 'responsabile' }))); await no('Lia, gia\' membro, si promuove con un invito', invia('lia', scrivi(`${C}/membri/lia`, { ruolo: 'responsabile', personaId: 'zoe', nome: 'Lia', invito: cod('r') }), scrivi(`${C}/inviti/${cod('r')}`, { usato: 'lia' }, ['usato'], true)));
    await si('Anna promuove Lia', cambia('anna', `${C}/membri/lia`, { ruolo: 'responsabile' })); await si('ora Lia legge i piani', leggi('lia', `${C}/piani/anna`)); await si('Anna toglie Tizio', togli('anna', `${C}/membri/tizio`)); await no('Tizio e\' fuori', leggi('tizio', `${C}/menu/2027-01-04`));

    for (const d of [`${C}/piani/anna`, `${C}/persone/lia/privato/fisico`, `${D}/membri/max`]) await si('admin legge ' + d, leggi('boss', d)); await si('admin crea una casa', crea('boss', 'case/tre', { nome: 'Tre' })); await si('admin invita', crea('boss', `case/tre/inviti/${cod('t')}`, inv())); await no('admin non nomina altri admin dall\'app', crea('boss', 'admin/anna', { ok: true }));
    await si('proprio promemoria', crea('lia', 'utenti/lia', { casa: 'uno' })); await no('promemoria altrui', leggi('anna', 'utenti/lia'));
    console.log(`Regole: ${n} controlli superati`);
  } catch (e) { console.error('FALLITO', e.message); process.exitCode = 1; } finally { em.kill(); }
})();
