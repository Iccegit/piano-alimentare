// Tre telefoni nella stessa casa: accesso, inviti, permessi, modifiche contemporanee, uso senza rete. Browser vero, regole vere sull'emulatore, persone inventate.
const { chromium } = require('playwright'), { spawn } = require('node:child_process'), assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs');
process.env.PORTA_EMULATORE ||= '8932';
const { PORTA: EM, P, scrivi, invia, avvia } = require('./emulatore.cjs'), PORTA = 8138, URL_ = `http://localhost:${PORTA}/`, FOTO = process.env.FOTO;
(async () => {
  let ferma, srv, b; const errori = [], telefoni = {};
  try {
    ferma = await avvia(); srv = spawn(process.execPath, [path.join(__dirname, '../strumenti/server.js')], { env: { ...process.env, PORTA } }); await new Promise(r => srv.stdout.once('data', r)); b = await chromium.launch({ args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests'] }); // la pagina deve poter raggiungere l'emulatore
    const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8'), finto = fs.readFileSync(path.join(__dirname, 'accesso-finto.js'), 'utf8');
    /** Un telefono nuovo. La CSP resta quella vera, con in piu' solo l'emulatore. */
    const telefono = async utente => {
      const c = await b.newContext({ viewport: { width: 360, height: 760 }, deviceScaleFactor: FOTO ? 2 : 1, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] }), p = await c.newPage(); p.setDefaultTimeout(8000);
      await c.route(URL_ + '**', r => { const u = new URL(r.request().url()).pathname, js = body => r.fulfill({ contentType: 'text/javascript', body });
        return u === '/' ? r.fulfill({ contentType: 'text/html', body: html.replace("connect-src 'self'", `connect-src 'self' http://127.0.0.1:${EM}`) }) : u === '/js/configurazione.js' ? js(`export const CONFIGURAZIONE = { apiKey: 'x', projectId: '${P}', appId: 'x' }; export const EMULATORE = ['127.0.0.1', ${EM}];`) : u === '/js/firebase/firebase-auth.js' ? js(finto) : r.continue(); });
      await p.addInitScript(u => { if (location.protocol !== 'about:') localStorage.setItem('prova-utente', u); }, utente);
      p.on('pageerror', e => errori.push(utente + ': ' + e.message)); p.on('console', m => m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|cleardot\.gif|Could not reach Cloud Firestore/.test(m.text()) && errori.push(utente + ': ' + m.text())); p.on('dialog', d => d.accept());
      const btn = (n, exact = true) => p.getByRole('button', { name: n, exact }), t = { p, c, btn, scheda: n => p.locator('#schede').getByText(n, { exact: true }).click(), giorno: n => p.locator('#giorni button').nth(n).click(), msg: x => p.locator('#messaggio', { hasText: x }).waitFor(), apriListe: () => p.evaluate(() => document.querySelectorAll('.lista').forEach(d => { d.open = true; })),
        foto: async n => { assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('dialog[open]')].every(d => d.scrollWidth <= d.clientWidth)), 'scorrimento laterale: ' + n); assert.deepEqual(await p.evaluate(() => [...(document.querySelector('dialog[open]') || document.body).querySelectorAll('button, summary, select')].filter(e => { const r = e.getBoundingClientRect(); return r.height && (r.height < 43.5 || (r.width < 43.5 && !e.closest('#giorni'))); }).map(e => e.outerHTML.slice(0, 80))), [], 'troppo piccoli: ' + n); assert.ok(!/\[object|undefined|NaN/.test(await p.evaluate(() => document.body.innerText)), n); if (FOTO) await p.screenshot({ path: `${FOTO}/${n}.png` }); } };
      telefoni[utente] = t; return t;
    };
    const passo = async (n, f) => { await f(); console.log('ok -', n); };
    const boss = await telefono('boss'), anna = await telefono('anna'), lia = await telefono('lia');

    await passo('amministratore: accesso, codice, casa nuova con i dati del telefono', async () => {
      await boss.p.goto(URL_);
      // Dati inventati gia' presenti sul telefono; il piano di Anna non scrive le quantita'.
      await boss.p.evaluate(async () => {
        const [{ validaPiano }, e] = await Promise.all([import('./js/formato.js'), import('./js/esempio.js')]), x = { allergeni: [], altreAllergie: [], piace: [], nonPiace: [] }, senza = validaPiano(e.PIANO_GIORNI).piano; for (const m of senza.menu) for (const o of m.opzioni) for (const i of o.ingredienti) { i.qta = null; i.unita = ''; }
        localStorage.setItem('piano-alimentare', JSON.stringify({ v: 1, eventi: [], menu: {}, persone: [{ id: 'anna', nome: 'Anna', ...x, pianoPerGiorno: Array(7).fill('pa'), sesso: 'f', nascita: 1985, attivita: 'normale', altezza: 165, peso: 61.5 }, { id: 'lia', nome: 'Lia', ...x, pianoPerGiorno: Array(7).fill('pl') }], piani: [{ ...senza, nome: 'Piano di Anna', id: 'pa', personaId: 'anna' }, { ...validaPiano(e.PIANO_OPZIONI).piano, nome: 'Piano di Lia', id: 'pl', personaId: 'lia' }] }));
      });
      await boss.p.reload(); await boss.scheda('Persone'); await boss.btn('Usa su più telefoni').click(); await boss.foto('accesso'); await boss.btn('Accedi con Google').click(); await boss.p.getByText('Sei l\'amministratore dell\'app?').click(); await boss.p.getByText('boss', { exact: true }).waitFor(); await boss.foto('codice');
      await invia('owner', scrivi('admin/boss', { ok: true })); await boss.p.getByLabel('Nuova casa').fill('Casa di prova'); await boss.foto('case'); await boss.btn('Crea la casa').click();
      await boss.p.getByText('Casa ancora vuota').waitFor(); await boss.foto('vuota'); await boss.btn('Caricali nella casa').click(); await boss.msg('Dati caricati nella casa'); await boss.p.getByText('Il tuo accesso: amministratore').waitFor();
      await boss.scheda('Menu'); await boss.btn('Crea il menu').click(); await boss.p.locator('.giorno').waitFor();
    });
    const invita = async (chi, ruolo) => { await boss.scheda('Persone'); await boss.btn('Invita').click(); await boss.p.locator('dialog select').first().selectOption({ label: chi }); await boss.p.locator('dialog select').nth(1).selectOption(ruolo); await boss.foto('invito'); await boss.btn('Crea il link').click(); const l = await boss.p.locator('dialog .codice').innerText(); await boss.foto('link'); await boss.btn('Chiudi').click(); return l.trim(); };
    let usato;
    await passo('inviti: ognuno entra come se stesso, il link vale una volta sola', async () => {
      const la = await invita('Anna', 'responsabile'), ll = usato = await invita('Lia', 'membro'); await boss.p.locator('main').getByText('Invito per Lia').waitFor(); await boss.foto('casa');
      for (const [t, l, ruolo] of [[anna, la, 'responsabile'], [lia, ll, 'membro']]) { await t.p.goto(l); await t.btn('Accedi con Google').click(); assert.ok(!(await t.p.evaluate(() => location.href)).includes('invito')); await t.btn('Entra nella casa').click(); await t.scheda('Persone'); await t.p.getByText(`Il tuo accesso: ${ruolo}`).waitFor(); }
      await boss.p.getByText('Lia, membro', { exact: true }).waitFor(); assert.equal(await boss.p.locator('main').getByText(/^Invito per/).count(), 0);
      const altro = await telefono('tizio'); await altro.p.goto(usato); await altro.btn('Accedi con Google').click(); await altro.btn('Entra nella casa').click(); await altro.msg('non è più valido'); await altro.c.close();
    });
    const piatto = (t, g, nome) => t.p.locator(`#giorno${g} .piatto`, { hasText: nome }).first();
    await passo('membro: vede il menu, cambia solo i propri piatti, non vede piano e misure altrui', async () => {
      await lia.foto('persone-membro'); assert.equal(await lia.p.getByText('Piano di Anna').count(), 0); await lia.p.getByText('visibili solo a questa persona').waitFor(); assert.equal(await lia.btn('Modifica').count(), 1); for (const n of ['Carica un piano', 'Invita', 'Aggiungi una persona', 'Ripristina', 'Scarica backup']) assert.equal(await lia.btn(n).count(), 0, n);
      await lia.btn('Modifica').click(); assert.ok(await lia.p.getByLabel('Obiettivo del piano').isDisabled()); assert.equal(await lia.btn('Elimina').count(), 0); await lia.btn('Chiudi').click();
      await lia.scheda('Menu'); await lia.giorno(1); await lia.p.locator('#giorno1').waitFor(); assert.equal(await lia.p.getByText('Menu non aggiornato').count(), 0); assert.equal(await lia.btn('Proponi un altro menu').count(), 0); await lia.foto('menu-membro');
      const cambiato = await lia.p.evaluate(async () => { const e = [...document.querySelectorAll('#giorno1 .piatto')]; for (const [i, x] of e.entries()) { x.click(); const d = document.querySelector('dialog'); if (d.open) { const a = d.querySelector('.piatto:not([disabled])'); if (a) { const t = a.querySelector('b').textContent; a.click(); return [i, t]; } d.close(); } } return null; }); assert.ok(cambiato, 'nessun piatto da cambiare');
      await boss.scheda('Menu'); await boss.giorno(1); await piatto(boss, 1, cambiato[1]).waitFor();
      // Un piatto della sola Anna: messaggio, nessuna finestra. Le quantita' indicative di Anna si vedono lo stesso.
      await lia.p.evaluate(async () => { for (let g = 0; g < 7; g++) { document.querySelectorAll('#giorni button')[g].click(); for (const x of document.querySelectorAll('.giorno .piatto')) if (!document.querySelector('dialog').open) { x.click(); if (/solo Anna/.test(document.getElementById('messaggio').textContent)) return; document.querySelector('dialog').close(); } } }); await lia.msg('Lo può cambiare solo Anna');
      await lia.p.getByText(/circa\s\d/).first().waitFor();
    });
    await passo('condivisione: la decide solo la persona', async () => {
      await anna.scheda('Persone'); await lia.scheda('Persone'); await anna.foto('persone-responsabile'); await anna.p.getByLabel('Mostra a tutta la casa').check(); await lia.p.getByText('Piano di Anna').waitFor(); await anna.p.getByLabel('Mostra a tutta la casa').uncheck(); await lia.p.getByText('visibili solo a questa persona').waitFor(); assert.equal(await lia.p.getByText('Piano di Anna').count(), 0);
    });
    await passo('spesa: due spunte nello stesso momento restano entrambe', async () => {
      for (const t of [anna, lia, boss]) { await t.scheda('Spesa'); await t.apriListe(); } const righe = t => t.p.locator('.lista .riga input'), nomi = await lia.p.locator('.lista .riga').allInnerTexts(); assert.deepEqual(nomi, await boss.p.locator('.lista .riga').allInnerTexts(), 'liste diverse');
      await Promise.all([righe(lia).nth(0).check(), righe(anna).nth(1).check()]); for (const t of [anna, lia, boss]) await t.p.waitForFunction(() => [...document.querySelectorAll('.lista .riga input')].slice(0, 2).every(i => i.checked));
      await lia.p.getByLabel('Altro da comprare').fill('candele'); await righe(anna).nth(2).check(); await lia.p.waitForTimeout(600); assert.equal(await lia.p.getByLabel('Altro da comprare').inputValue(), 'candele', 'testo perso'); await lia.btn('Aggiungi').click(); await boss.p.getByText('candele').waitFor(); await lia.p.waitForFunction(() => { document.querySelectorAll('.lista').forEach(d => { d.open = true; }); return document.querySelectorAll('.lista .riga input')[2].checked; });
    });
    await passo('finestra aperta mentre un altro telefono cambia i dati', async () => {
      await lia.scheda('Persone'); await lia.btn('Modifica').click(); await lia.p.getByLabel('Peso in kg').fill('58'); await boss.scheda('Persone'); await boss.btn('Modifica').nth(1).click(); await boss.p.getByLabel('Alimenti preferiti').fill('riso'); await boss.btn('Salva').click(); await lia.p.waitForTimeout(600); assert.equal(await lia.p.getByLabel('Peso in kg').inputValue(), '58'); await lia.p.getByLabel('Alimenti non graditi').fill('tonno'); await lia.btn('Salva').click();
      await boss.p.getByText('No: tonno').waitFor(); await boss.p.getByText('Sì: riso').waitFor(); await boss.btn('Modifica').nth(1).click(); assert.equal(await boss.p.getByLabel('Peso in kg').inputValue(), '58'); await boss.btn('Chiudi').click();
    });
    await passo('gusti cambiati: avviso, rigenera solo chi gestisce', async () => {
      await lia.scheda('Menu'); await lia.p.getByText('Chiedi a chi gestisce la casa').waitFor(); await lia.foto('da-rigenerare'); assert.equal(await lia.btn('Rigenera').count(), 0); await anna.scheda('Menu'); await anna.btn('Rigenera').click(); await lia.p.getByText('Menu non aggiornato').waitFor({ state: 'detached' });
    });
    await passo('senza rete: si continua e poi si allinea', async () => {
      await lia.scheda('Spesa'); await lia.c.setOffline(true); await lia.p.getByText('Sei senza rete').waitFor(); await lia.p.getByLabel('Altro da comprare').fill('fiammiferi'); await lia.btn('Aggiungi').click(); await lia.p.getByText('fiammiferi').waitFor(); await boss.scheda('Spesa'); await boss.p.getByLabel('Altro da comprare').fill('spugne'); await boss.btn('Aggiungi').click(); await lia.c.setOffline(false);
      await boss.p.getByText('fiammiferi').waitFor({ timeout: 30000 }); await lia.p.getByText('spugne').waitFor(); await lia.p.reload(); await lia.scheda('Spesa'); await lia.p.getByText('fiammiferi').waitFor();
    });
    await passo('evento dal membro; persona tolta dalla casa: dati via dal telefono', async () => {
      await lia.scheda('Eventi'); await lia.btn('Aggiungi un evento').click(); await lia.p.getByLabel('Cosa').fill('Cinema'); await lia.btn('Salva').click(); await boss.scheda('Eventi'); await boss.p.getByText('Cinema').waitFor();
      await boss.scheda('Persone'); await boss.btn('Togli Lia dalla casa').click(); await lia.msg('Non fai più parte'); await lia.scheda('Persone'); await lia.btn('Usa su più telefoni').waitFor(); assert.equal(await lia.p.getByText('Allergie:').count(), 0);
    });
    await passo('casa vuota: chi la gestirà entra, carica i dati del suo telefono e dice chi è', async () => {
      await boss.scheda('Persone'); const dati = await boss.p.evaluate(() => localStorage.getItem('piano-alimentare')); await boss.btn('Cambia casa').click(); await boss.p.getByLabel('Nuova casa').fill('Casa due'); await boss.btn('Crea la casa').click(); await boss.p.locator('main').getByText('Casa due').waitFor(); await boss.btn('Invita').click(); await boss.foto('invito-vuota'); await boss.btn('Crea il link').click(); const l = (await boss.p.locator('dialog .codice').innerText()).trim(); await boss.btn('Chiudi').click(); await boss.p.locator('main').getByText('Invito per chi gestirà la casa').waitFor();
      const ugo = await telefono('ugo'); await ugo.p.goto(URL_); await ugo.p.evaluate(d => localStorage.setItem('piano-alimentare', d.replaceAll('"Anna"', '"Ugo"')), dati); await ugo.p.goto('about:blank'); await ugo.p.goto(l); await ugo.btn('Accedi con Google').click(); await ugo.btn('Entra nella casa').click(); await ugo.scheda('Persone'); await ugo.btn('Caricali nella casa').click(); await ugo.msg('Dati caricati nella casa');
      await ugo.p.getByText('Quale persona sei?').waitFor(); await ugo.foto('chi-sei'); await ugo.btn('Ugo').click(); await ugo.p.getByText('Quale persona sei?').waitFor({ state: 'detached' }); await ugo.p.getByLabel('Mostra a tutta la casa').waitFor(); await boss.p.getByText('Ugo, responsabile').waitFor(); assert.equal(await boss.p.getByText('Quale persona sei?').count(), 0);
      await ugo.btn('Invita').click(); await ugo.btn('Crea il link').click(); await ugo.p.getByText(/^Invito per Lia/).first().waitFor(); await ugo.c.close();
    });
    await passo('uscita e rientro', async () => {
      await anna.scheda('Persone'); await anna.btn('Esci').click(); await anna.p.waitForEvent('load'); await anna.scheda('Persone'); assert.equal(await anna.p.getByText('Allergie:').count(), 0); assert.deepEqual(await anna.p.evaluate(async () => (await indexedDB.databases()).map(d => d.name).filter(n => /firestore/.test(n))), [], 'dati rimasti sul telefono'); await anna.btn('Usa su più telefoni').click(); await anna.btn('Accedi con Google').click(); await anna.p.getByText('Il tuo accesso: responsabile').waitFor(); await anna.scheda('Menu'); await anna.foto('menu-responsabile');
    });
    assert.deepEqual(errori, []); console.log('Tutto superato');
  } catch (e) {
    console.error('FALLITO', String(e.stack || e).slice(0, 1500), errori); process.exitCode = 1;
    for (const [n, t] of Object.entries(telefoni)) await t.p.screenshot({ path: path.join(process.env.FOTO || require('node:os').tmpdir(), `fallito-${n}.png`) }).catch(() => {});
  } finally { await b?.close(); srv?.kill(); ferma?.(); }
})();
