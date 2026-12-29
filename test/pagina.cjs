// Prova nel browser vero. Richiede Playwright con Chromium (gia' presente nelle sessioni cloud).
const { chromium } = require('playwright'), { spawn } = require('node:child_process'), assert = require('node:assert/strict'), path = require('node:path');
const PORTA = 8137, URL_ = `http://localhost:${PORTA}/`, FOTO = process.env.FOTO;
(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, '../strumenti/server.js')], { env: { ...process.env, PORTA } });
  await new Promise(r => srv.stdout.once('data', r));
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 360, height: 760 }, deviceScaleFactor: 2, permissions: ['clipboard-read', 'clipboard-write'] }), p = await c.newPage(), errori = [];
  p.on('pageerror', e => errori.push(e.message)); p.on('console', m => m.type() === 'error' && errori.push(m.text())); p.on('dialog', d => d.accept());
  const btn = (n, exact = true) => p.getByRole('button', { name: n, exact }), scheda = n => p.locator('#schede').getByText(n, { exact: true }).click();
  const stretta = async dove => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && (!document.querySelector('dialog').open || document.querySelector('dialog').scrollWidth <= document.querySelector('dialog').clientWidth)), 'scorrimento laterale: ' + dove);
  // Ogni comando visibile deve essere abbastanza grande da toccare (nella striscia dei giorni conta l'altezza).
  const toccabili = async n => assert.deepEqual(await p.evaluate(() => [...(document.querySelector('dialog[open]') || document.body).querySelectorAll('button, summary, select, input:not([type=checkbox])')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.height < 43.5 || (r.width < 43.5 && !e.closest('#giorni'))); }).map(e => e.outerHTML.slice(0, 80))), [], 'troppo piccoli: ' + n);
  const foto = async n => { await stretta(n); await toccabili(n); assert.ok(!/\[object|undefined|NaN/.test(await p.evaluate(() => document.body.innerText)), 'testo rotto: ' + n); if (FOTO) await p.screenshot({ path: `${FOTO}/${n}.png` }); };
  const giorno = n => p.locator('#giorni button').nth(n).click(), apriListe = () => p.evaluate(() => document.querySelectorAll('.lista').forEach(d => { d.open = true; }));
  const passo = async (n, f) => { await f(); console.log('ok -', n); };
  try {
    await p.goto(URL_);
    await passo('persona con allergia', async () => {
      await btn('Aggiungi una persona').first().click(); await p.getByLabel('Nome o soprannome').fill('Lia <b>x</b>'); await p.getByLabel('Glutine').check(); await p.getByLabel('Alimenti non graditi').fill('uova');
      await foto('persona'); await btn('Salva').click(); await p.getByText('Allergie: Glutine').waitFor(); assert.equal(await p.locator('main h2 b').count(), 0);
    });
    await passo('importazione: errore, controllo, conferma', async () => {
      await btn('Carica un piano').click(); await btn('Copia la richiesta').click(); assert.match(await p.evaluate(() => navigator.clipboard.readText()), /FORMATO/);
      await p.getByLabel('Risposta di Claude').fill('{"menu":['); await btn('Controlla').click(); await p.getByText('Non posso ancora caricarlo').waitFor();
      const d = await p.evaluate(async () => { const m = await import('./js/esempio.js'); return JSON.stringify({ ...m.PIANO_GIORNI, nome: 'Piano <img src=x>', dubbi: ['Quantità poco leggibile'] }); });
      const [fp] = await Promise.all([p.waitForEvent('filechooser'), btn('Apri un file').click()]); await fp.setFiles({ name: 'piano.json', mimeType: 'application/octet-stream', buffer: Buffer.from('```json\n' + d + '\n```') }); await p.getByText('File letto').waitFor(); await foto('importa'); await btn('Controlla').click(); await p.getByText('Quantità poco leggibile').waitFor(); assert.equal(await p.locator('dialog img').count(), 0);
      await p.locator('dialog').getByText('pasta 80 g [glutine], passata di pomodoro 100 g', { exact: false }).first().waitFor(); await p.locator('dialog').getByText('pesce: almeno 3').waitFor(); assert.ok(await btn('Salva il piano').isDisabled()); assert.ok(await btn('Salva il piano').evaluate(e => getComputedStyle(e).opacity < 1), 'disattivato ma sembra attivo'); await foto('conferma'); await p.getByLabel('Ho confrontato tutto').check(); await btn('Salva il piano').click();
    });
    await passo('menu senza glutine, con scambi', async () => {
      await scheda('Menu'); await btn('Crea il menu').click(); await p.locator('.giorno').waitFor(); let gallette = 0;
      for (let g = 0; g < 7; g++) { await giorno(g); await p.locator('#giorno' + g).waitFor(); assert.ok(await p.locator('.piatto').count() >= 4); assert.equal(await p.locator('main').getByText(/(^|[ ,:])pasta \d/).count(), 0); gallette += await p.getByText('gallette di riso al posto di pane').count(); }
      assert.ok(gallette > 0); await foto('menu');
      await btn('Tutta la settimana').click(); assert.equal(await p.locator('.compatto').count(), 7); await foto('settimana'); await p.locator('.compatto').nth(3).click(); await p.locator('#giorno3').waitFor(); assert.equal(await p.locator('#giorni [aria-current]').count(), 1);
      await p.getByLabel('Settimana successiva').click(); await p.getByText('Torna a oggi').click(); await p.locator('.giorno', { hasText: 'Oggi' }).waitFor();
    });
    await passo('cambio di un piatto', async () => {
      await giorno(0); const piatto = p.locator('#giorno0 .piatto', { hasText: /Mela|Banana/ }), prima = await piatto.locator('b').innerText(); await piatto.click(); const alt = p.locator('dialog .piatto:not([disabled])'); for (let k = 0; k < await alt.count(); k++) assert.match(await alt.nth(k).innerText(), /alla scelta attuale/); assert.match((await alt.first().locator('.piu').allInnerTexts()).join(' '), /^([+-]?\d+ ?){4}$/); assert.match(await p.locator('dialog .attuale .valori').innerText(), /kcal\s+\d+/); await foto('alternative'); await alt.first().click();
      assert.notEqual(await p.locator('#giorno0 .piatto', { hasText: /Mela|Banana/ }).locator('b').innerText(), prima);
    });
    await passo('evento: menu da aggiornare, pasto fuori', async () => {
      await scheda('Eventi'); await btn('Aggiungi un evento').click(); await p.getByLabel('Cosa').fill('Pizza'); await p.getByLabel('Come cambia il menu').selectOption('ospiti'); assert.ok(await p.getByLabel(/^Quanti ospiti/).isVisible()); await p.getByLabel('Come cambia il menu').selectOption('fuori'); assert.ok(!await p.getByLabel(/^Quanti ospiti/).isVisible()); await p.getByLabel('Cena', { exact: true }).uncheck(); await btn('Salva').click(); assert.ok(await p.evaluate(() => { const m = document.getElementById('messaggio'), r = m.getBoundingClientRect(); return /almeno un pasto/.test(m.textContent) && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === m; }), 'messaggio coperto'); if (FOTO) await p.screenshot({ path: `${FOTO}/messaggio.png` }); await p.getByLabel('Cena', { exact: true }).check(); await p.getByLabel('Da aggiungere alla spesa').fill('torta'); await foto('evento'); await btn('Salva').click();
      await scheda('Menu'); await p.getByText('Menu non aggiornato').waitFor(); await btn('Rigenera').click(); assert.equal(await p.getByText('Menu non aggiornato').count(), 0); await p.getByText('Fuori: Lia').waitFor();
      await p.getByText('Fuori: Lia').click(); await btn('Aggiungi Big Mac').click(); await p.locator('dialog').getByText('Allergeni non verificati').first().waitFor(); await p.locator('dialog').getByText('Totale: 544 kcal').waitFor(); assert.equal(await p.getByRole('link', { name: 'Tabella ufficiale degli allergeni' }).getAttribute('href'), 'https://www.mcdonalds.it/allergeni'); await foto('mc'); await btn('Salva').click();
      await p.getByText("McDonald's: Big Mac").waitFor(); assert.equal(await p.getByText('Menu non aggiornato').count(), 0); await p.getByText('Fuori: Lia').scrollIntoViewIfNeeded(); await foto('mc-menu');
    });
    await passo('pranzo rapido da McDonald\'s, in due giorni e ritorno al piano', async () => {
      const contaRapidi = async () => { let n = 0; for (let g = 0; g < 7; g++) { await giorno(g); n += await btn("Pranzo da McDonald's").count(); } return n; }, n = await contaRapidi(); assert.ok(n >= 2 && n <= 5, String(n)); await giorno(1); await p.locator('#giorno1').getByRole('button', { name: "Pranzo da McDonald's" }).click(); await p.locator('dialog').getByLabel('Mer').check(); await foto('rapido');
      await p.locator('dialog .piatto', { hasText: 'Double Cheeseburger' }).click();
      for (const g of [2, 1]) await giorno(g), await p.locator('#giorno' + g).getByText("McDonald's: Double Cheeseburger, Patatine piccole").waitFor();
      assert.equal(await p.getByText('Menu non aggiornato').count(), 0); await p.locator('#giorno1 h3', { hasText: 'Pranzo' }).scrollIntoViewIfNeeded(); await foto('rapido-menu');
      for (const g of [1, 2]) { await giorno(g); await p.locator('#giorno' + g + ' .piatto', { hasText: 'Double Cheeseburger' }).click(); await btn('Torna al piatto del piano').click(); }
      assert.equal(await contaRapidi(), n);
    });
    await passo('spesa: spunta conservata, sposta tra i freschi, aggiunta a mano', async () => {
      await scheda('Spesa'); await foto('spesa-inizio'); await apriListe(); await p.getByText('torta (Pizza)').waitFor(); const scorte = p.locator('.lista', { hasText: 'Scorte del mese' }); assert.match(await scorte.locator('summary').innerText(), /0 di \d+ presi/); await p.getByLabel(/^riso/).check(); assert.match(await scorte.locator('summary').innerText(), /1 di \d+ presi/); assert.ok(await p.evaluate(() => document.activeElement?.type === 'checkbox'), 'fuoco perso'); await p.getByLabel('Altro da comprare').fill('detersivo'); await btn('Aggiungi').click(); await foto('spesa');
      await p.reload(); await scheda('Spesa'); await apriListe(); assert.ok(await p.getByLabel(/^riso/).isChecked()); await p.getByText('detersivo').waitFor();
      await p.locator('#settimana').getByLabel('Settimana successiva').click(); await scheda('Menu'); await btn('Crea il menu').click(); await scheda('Spesa'); await apriListe(); assert.ok(await p.getByLabel(/^riso/).isChecked(), 'scorta non ricordata'); await p.locator('#settimana').getByLabel('Settimana precedente').click();
      await p.getByLabel("Sposta riso in un'altra spesa").click(); await btn('Freschi').click(); assert.equal(await scorte.getByText('riso', { exact: true }).count(), 0);
      await btn('Copia la lista').first().click(); assert.match(await p.evaluate(() => navigator.clipboard.readText()), /^Spesa della settimana\n- /);
    });
    await passo('backup e ripristino', async () => {
      await scheda('Persone'); const [dl] = await Promise.all([p.waitForEvent('download'), btn('Scarica backup').click()]), file = await dl.path();
      await btn('Cancella tutto').click(); assert.equal(await p.getByText('Allergie:').count(), 0);
      const [fc] = await Promise.all([p.waitForEvent('filechooser'), btn('Ripristina').click()]); await fc.setFiles({ name: 'b.json', mimeType: 'application/json', buffer: require('node:fs').readFileSync(file) }); await p.getByText('Allergie: Glutine').waitFor();
    });
    await passo('senza rete', async () => {
      await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); srv.kill(); await c.setOffline(true); await p.reload(); await scheda('Spesa'); await p.getByText('detersivo').waitFor();
    });
    await passo('esempio per due persone', async () => {
      await scheda('Persone'); await btn('Cancella tutto').click(); await btn('Prova con un esempio').click(); await p.getByText('Marco (esempio):').first().waitFor(); assert.equal(await p.getByText('Da sistemare').count(), 0); await foto('esempio');
      await scheda('Persone'); await btn('Modifica').first().click(); await p.getByLabel('Pesce', { exact: true }).check(); await btn('Salva').click(); await scheda('Menu'); await btn('Rigenera').click(); await p.locator('.avviso .vai, .avviso summary').first().waitFor({ state: 'attached' }); const det = p.locator('.avviso summary').first(); if (await det.count()) await det.click(); await p.locator('.avviso .vai').first().scrollIntoViewIfNeeded(); await p.getByText(/pesce 0 volte.*Nel menu non c'è un piatto da cambiare/).waitFor(); await foto('avvisi'); assert.ok(await p.locator('#giorni .segnato').count() > 0); await p.locator('.avviso .vai').first().click(); await p.locator('dialog h2', { hasText: 'Cambia' }).waitFor(); await btn('Chiudi').click(); if (await p.locator('.avviso .vai').count()) assert.ok(await p.locator('main').getByText(/^Proposta: |^Da sapere: |^Suggerimento: |^Da sistemare: /).count()); await p.getByText('Sostituzioni proposte', { exact: true }).waitFor(); assert.equal(await p.getByText('Da sistemare').count(), 0); await foto('proposte');
      await p.locator('.piatto', { has: p.locator('.proposta') }).first().click(); assert.ok(await p.locator('dialog .piatto:not([disabled])').count() >= 2); await p.locator('dialog').getByText(/kcal, proteine/).first().waitFor(); await foto('scelte'); await btn('Chiudi').click(); await scheda('Spesa'); await p.evaluate(() => scrollTo(0, [...document.querySelectorAll('h2')].find(x => /Scorte/.test(x.textContent)).offsetTop - 20)); await foto('scorte');
    });
    await passo("pranzo da McDonald's: una persona, l'altra o tutte e due", async () => {
      await scheda('Persone'); await btn('Cancella tutto').click(); await btn('Prova con un esempio').click(); await scheda('Menu');
      const pranzo = p.locator('.giorno .scheda', { has: p.locator('h3', { hasText: 'Pranzo' }) }), rapido = async (chi, menu) => { await btn("Pranzo da McDonald's").click(); for (const n of chi) await p.locator('dialog').getByLabel(n).check(); await p.locator('dialog .piatto', { hasText: menu }).click(); };
      const fuori = n => pranzo.locator('.piatto', { hasText: 'Fuori: ' + n }), pasta = async () => { await scheda('Spesa'); await apriListe(); const t = await p.locator('.lista label').allInnerTexts(); await scheda('Menu'); return t.join('|'); };
      const giorni = { Anna: 0, Marco: 1 }, intera = await pasta();
      for (const [n, g] of Object.entries(giorni)) {
        const altro = n === 'Anna' ? 'Marco' : 'Anna'; await giorno(g); await rapido([n], 'Double Cheeseburger'); await fuori(n).waitFor(); assert.equal(await fuori(altro).count(), 0);
        assert.ok(await pranzo.locator('.di', { hasText: altro }).count() > 0, altro + ' ha perso il pranzo'); assert.equal(await pranzo.locator('.di', { hasText: n }).count(), 0); assert.notEqual(await pasta(), intera, 'spesa invariata');
      }
      await giorno(0); await btn("Pranzo da McDonald's").click(); await p.locator('dialog h2', { hasText: "McDonald's: Marco" }).waitFor(); await p.locator('dialog .piatto', { hasText: 'Chickenburger' }).click();
      assert.match(await fuori('Anna').innerText(), /Double Cheeseburger/); assert.match(await fuori('Marco').innerText(), /Chickenburger/); assert.equal(await btn("Pranzo da McDonald's").count(), 0);
      await giorno(2); await rapido([], 'Chickenburger'); await p.getByText("Scegli chi va da McDonald's").waitFor(); await foto('rapido-chi'); await btn('Chiudi').click(); await rapido(['Anna', 'Marco'], 'Chickenburger'); await fuori('Anna').waitFor(); await fuori('Marco').waitFor(); assert.equal(await p.getByText('Da sistemare').count(), 0); assert.equal(await p.locator('#giorni .grave').count(), 0); await foto('rapido-due');
      await fuori('Anna').click(); await btn('Torna al piatto del piano').click(); assert.equal(await fuori('Anna').count(), 0); await fuori('Marco').waitFor();
    });
    await passo('piano di soli elenchi: piatti composti, ogni alimento si cambia da solo', async () => {
      await scheda('Persone'); await btn('Cancella tutto').click(); await btn('Aggiungi una persona').first().click(); await p.getByLabel('Nome o soprannome').fill('Lia'); await btn('Salva').click();
      const v = (pasto, componente, ...x) => ({ pasto, componente, opzioni: x.map(([n, q, g]) => ({ nome: n, ingredienti: [{ alimento: n, qta: q, unita: 'g', gruppi: [g] }] })) });
      const menu = ['pranzo', 'cena'].flatMap(q => [v(q, 'primo', ['riso', 70, 'cereali'], ['pasta', 70, 'cereali'], ['pane', 60, 'cereali']), v(q, 'secondo', ['pesce', 150, 'pesce'], ['legumi secchi', 50, 'legumi'], ['uovo', 120, 'uova']), v(q, 'contorno', ['verdura', 200, 'verdura']), v(q, 'condimento', ['olio extravergine', 10, 'grassi'])]);
      await btn('Carica un piano').click(); await p.getByLabel('Risposta di Claude').fill(JSON.stringify({ menu })); await btn('Controlla').click(); await p.getByLabel(/Ho confrontato/).check(); await btn('Salva il piano').click();
      await scheda('Menu'); await btn('Crea il menu').click(); await giorno(0); const piatti = p.locator('.composto'); assert.equal(await piatti.count(), 2); const prima = await piatti.first().locator('h4').innerText(); assert.match(prima, / con .+ e /); assert.equal(await piatti.first().locator('.piatto').count(), 4);
      await foto('composto'); await piatti.first().locator('.piatto').nth(1).click(); await p.locator('dialog').getByText('Sta bene con il resto del pasto').first().waitFor(); await foto('composto-scelte'); await p.locator('dialog .piatto:not([disabled])').first().click();
      assert.notEqual(await piatti.first().locator('h4').innerText(), prima); await btn('Tutta la settimana').click(); assert.match(await p.locator('.compatto').first().innerText(), / con .+ e /);
    });
    await passo('piano senza quantita\': con il profilo compaiono quantita\' indicative; a un minorenne niente calorie', async () => {
      await scheda('Persone'); await btn('Cancella tutto').click(); await btn('Aggiungi una persona').first().click(); await p.getByLabel('Nome o soprannome').fill('Lia'); await btn('Salva').click();
      const v = (pasto, componente, n, g) => ({ pasto, componente, opzioni: [{ nome: n, ingredienti: [{ alimento: n, qta: null, unita: '', gruppi: [g] }] }] });
      await btn('Carica un piano').click(); await p.getByLabel('Risposta di Claude').fill(JSON.stringify({ menu: ['pranzo', 'cena'].flatMap(q => [v(q, 'primo', 'pasta', 'cereali'), v(q, 'secondo', 'petto di pollo', 'carne bianca'), v(q, 'contorno', 'spinaci', 'verdura')]) })); await btn('Controlla').click(); await p.getByLabel(/Ho confrontato/).check(); await btn('Salva il piano').click();
      await scheda('Menu'); await btn('Crea il menu').click(); await giorno(0); const menu = p.locator('#vista'); assert.doesNotMatch(await menu.innerText(), /circa\s\d/);
      const profilo = async (eta, meta = 'dimagrire', cm = '', kg = '') => { await scheda('Persone'); await btn('Modifica').click(); await p.getByLabel('Sesso').selectOption('f'); await p.getByLabel('Anno di nascita').fill(String(new Date().getFullYear() - eta)); await p.getByLabel('Stile di vita').selectOption('sportiva'); await p.getByLabel('Obiettivo del piano').selectOption(meta); await p.getByLabel('Altezza in cm').fill(cm); await p.getByLabel('Peso in kg').fill(kg); await foto('profilo'); await btn('Salva').click(); return menu.innerText(); };
      assert.match(await profilo(35), /kcal al giorno/); const ragazza = await profilo(15); assert.doesNotMatch(ragazza, /kcal/); assert.match(ragazza, /non viene applicato ai minorenni/);
      assert.match(await profilo(15, 'forma'), /servono altezza e peso/); const forma = await profilo(15, 'forma', '163', '60.5'); assert.match(forma, /altezza e peso inseriti/); assert.doesNotMatch(forma, /kcal|servono altezza|60[.,]5/);
      await scheda('Menu'); assert.match(await menu.innerText(), /circa\s\d+\sg/); await scheda('Spesa'); assert.match(await menu.innerText(), /circa\s[\d,]+\sk?g/);
    });
    await passo('non ho un piano: menu di base solo per adulti sani, sostituito dal piano vero', async () => {
      await scheda('Persone'); await btn('Cancella tutto').click(); await btn('Aggiungi una persona').first().click(); await p.getByLabel('Nome o soprannome').fill('Lia'); await btn('Salva').click();
      const dati = async (eta, meta = '') => { await p.getByLabel('Sesso').selectOption('f'); await p.getByLabel('Anno di nascita').fill(String(new Date().getFullYear() - eta)); await p.getByLabel('Stile di vita').selectOption('normale'); await p.getByLabel('Obiettivo del piano').selectOption(meta); await btn('Salva').click(); };
      await btn('Non ho un piano').click(); await p.getByText('servono sesso, anno di nascita').waitFor(); await btn('Completa i dati').click(); await dati(16);
      await btn('Non ho un piano').click(); await p.getByText('Fino a 18 anni').waitFor(); assert.equal(await btn('Usa il menu di base').count(), 0); await btn('Chiudi').click(); await btn('Modifica').click(); await dati(40, 'dimagrire');
      await btn('Non ho un piano').click(); await p.getByText('serve solo a mantenere il peso').waitFor(); await btn('Chiudi').click(); await btn('Modifica').click(); await dati(40);
      await btn('Non ho un piano').click(); assert.ok(await btn('Usa il menu di base').isDisabled()); await foto('base'); await p.getByLabel(/Nessuno di questi casi/).check(); await btn('Usa il menu di base').click();
      assert.equal(await btn('Non ho un piano').count(), 0); await foto('base-persona'); await p.locator('#vista').getByText('Menu di base (non').click(); await p.locator('dialog').getByText('non una dieta').first().waitFor(); await foto('base-piano'); await btn('Chiudi').click();
      await btn('Modifica').click(); assert.ok(await p.getByLabel('Obiettivo del piano').isDisabled()); await btn('Chiudi').click();
      await scheda('Menu'); await btn('Crea il menu').click(); await giorno(0); assert.equal(await p.locator('.composto').count(), 2); assert.match(await p.locator('#vista').innerText(), /circa\s\d+\sg/); await foto('base-menu'); await scheda('Spesa'); assert.ok(await p.locator('.lista .riga').count() > 10);
      await scheda('Persone'); await btn('Carica un piano').click(); await p.getByLabel('Risposta di Claude').fill(JSON.stringify({ nome: 'Piano vero', menu: [{ pasto: 'cena', opzioni: [{ nome: 'riso', ingredienti: [{ alimento: 'riso', qta: 80, unita: 'g' }] }] }] })); await btn('Controlla').click(); await p.getByLabel(/Ho confrontato/).check(); await btn('Salva il piano').click();
      await p.locator('#vista').getByText('Piano vero').waitFor(); assert.equal(await p.getByText('Menu di base (non').count(), 0); assert.match(await p.locator('#vista').innerText(), /Lun, Mar, Mer, Gio, Ven, Sab, Dom/);
    });
    await passo('calorie per pasto e per giorno: solo adulti con anno di nascita', async () => {
      await scheda('Persone'); await btn('Cancella tutto').click(); await btn('Prova con un esempio').first().click(); await scheda('Menu'); await giorno(0); const cal = p.locator('#vista .calorie');
      assert.equal(await cal.count(), 0, 'calorie senza anno di nascita'); await p.getByText(/Per vedere le calorie di Anna/).waitFor();
      const anno = async (n, eta) => { await scheda('Persone'); await p.locator('section.scheda', { hasText: n }).getByRole('button', { name: 'Modifica' }).click(); await p.getByLabel('Anno di nascita').fill(String(new Date().getFullYear() - eta)); await btn('Salva').click(); };
      await anno('Anna (esempio)', 40); await anno('Marco (esempio)', 16); await scheda('Menu'); const testi = await cal.allInnerTexts(); assert.ok(testi.length >= 4); assert.ok(testi.every(t => /^Anna \(esempio\): (circa|almeno) \d+ kcal$/.test(t)), testi.join(' / ')); assert.equal(await p.getByText(/Per vedere le calorie/).count(), 0);
      const n = t => Number(t.match(/(\d+) kcal/)[1]), somma = testi.slice(1).reduce((x, t) => x + n(t), 0); assert.ok(Math.abs(n(testi[0]) - somma) <= 30, 'il totale non e\' la somma dei pasti');
      await anno('Marco (esempio)', 35); await scheda('Menu'); assert.match(await cal.first().innerText(), /Anna[^]*Marco/); await foto('calorie'); await btn('Tutta la settimana').click(); assert.equal(await cal.count(), 7); await foto('calorie-settimana');
    });
    await passo('piano su due settimane con pasto libero', async () => {
      await scheda('Persone'); await btn('Cancella tutto').click(); await btn('Aggiungi una persona').first().click(); await p.getByLabel('Nome o soprannome').fill('Lia'); await p.getByLabel('Anno di nascita').fill(String(new Date().getFullYear() - 40)); await btn('Salva').click();
      const o = (nome, ...x) => ({ nome, ingredienti: x.map(alimento => ({ alimento, qta: 80, unita: 'g' })) }), g = giorno => ({ giorno, pasto: 'pranzo', opzioni: [o('Riso e ceci (settimana 1)', 'riso', 'ceci'), o('Pasta e tonno (settimana 2)', 'pasta', 'tonno')] });
      await btn('Carica un piano').click(); await p.getByLabel('Risposta di Claude').fill(JSON.stringify({ menu: [g('lun'), { giorno: 'lun', pasto: 'cena', opzioni: [o('Pasto libero controllato: es. pizza margherita (settimana 1)'), o('Pasto libero controllato: es. cena fuori (settimana 2)')] }] })); await btn('Controlla').click();
      await p.getByText('Il piano è su 2 settimane').waitFor(); await p.getByLabel(/Ho confrontato/).check(); await btn('Salva il piano').click(); await scheda('Menu'); await btn('Crea il menu').click(); await giorno(0);
      await p.locator('.piatto', { hasText: 'Pasto libero controllato' }).waitFor(); await p.getByText('I pasti liberi e quelli fuori casa').waitFor(); assert.match(await p.locator('.calorie.totale').innerText(), /^almeno/); await foto('libero');
      await p.locator('.piatto', { hasText: /Riso e ceci|Pasta e tonno/ }).click(); assert.equal(await p.locator('dialog .piatto').count(), 2); await btn('Chiudi').click(); await p.locator('.piatto', { hasText: 'Pasto libero' }).click(); assert.equal(await p.locator('dialog .piatto').count(), 2); await foto('libero-scelte'); await btn('Chiudi').click();
    });
    await passo('versione nuova: avviso e pulsante, non alla prima visita', async () => {
      // Una copia dell'app servita a parte, che si puo' cambiare mentre la pagina e' aperta.
      const fs = require('node:fs'), copia = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'piano-')), qui = path.join(__dirname, '..'), altra = PORTA + 100;
      for (const f of ['index.html', 'style.css', 'sw.js', 'manifest.webmanifest', 'package.json', 'icone', 'js', 'strumenti']) fs.cpSync(path.join(qui, f), path.join(copia, f), { recursive: true });
      const s2 = spawn(process.execPath, [path.join(copia, 'strumenti/server.js')], { env: { ...process.env, PORTA: altra } }); await new Promise(r => s2.stdout.once('data', r)); const c2 = await b.newContext({ viewport: { width: 360, height: 760 } }), q = await c2.newPage();
      try {
        await q.goto(`http://localhost:${altra}/`); await q.waitForFunction(() => !!navigator.serviceWorker.controller); await q.waitForTimeout(500); assert.equal(await q.locator('#novita > *').count(), 0, 'avviso alla prima visita');
        await q.reload(); await q.waitForTimeout(500); assert.equal(await q.locator('#novita > *').count(), 0, 'avviso senza novita\'');
        const cambia = (f, x, y) => fs.writeFileSync(path.join(copia, f), fs.readFileSync(path.join(copia, f), 'utf8').replace(x, y)); cambia('index.html', '<title>Piano alimentare', '<title>Versione due'); cambia('sw.js', /VERSIONE = '\w+'/, "VERSIONE = 'due'");
        await q.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update())); await q.getByText('Nuova versione pronta').waitFor(); assert.equal(await q.title(), 'Piano alimentare'); assert.ok((await q.getByRole('button', { name: 'Aggiorna' }).boundingBox()).height >= 43.5); if (FOTO) await q.screenshot({ path: `${FOTO}/novita.png` });
        await q.locator('#schede').getByText('Persone').click(); assert.equal(await q.locator('#novita button').count(), 1, 'sparito cambiando sezione'); await q.getByRole('button', { name: 'Aggiorna' }).click(); await q.waitForFunction(() => document.title === 'Versione due'); assert.equal(await q.locator('#novita > *').count(), 0);
      } finally { s2.kill(); await c2.close(); fs.rmSync(copia, { recursive: true }); }
    });
    assert.deepEqual(errori, []); console.log('Tutto superato');
  } catch (e) { console.error('FALLITO', e, errori); process.exitCode = 1; } finally { srv.kill(); await b.close(); }
})();
