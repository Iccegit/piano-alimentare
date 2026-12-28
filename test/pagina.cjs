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
  const foto = async n => { await stretta(n); assert.ok(!/\[object|undefined|NaN/.test(await p.evaluate(() => document.body.innerText)), 'testo rotto: ' + n); if (FOTO) await p.screenshot({ path: `${FOTO}/${n}.png` }); };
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
      await p.locator('dialog').getByText('pasta 80 g [glutine], passata di pomodoro 100 g', { exact: false }).first().waitFor(); await p.locator('dialog').getByText('pesce: almeno 3').waitFor(); assert.ok(await btn('Salva il piano').isDisabled()); await foto('conferma'); await p.getByLabel('Ho confrontato tutto').check(); await btn('Salva il piano').click();
    });
    await passo('menu senza glutine, con scambi', async () => {
      await scheda('Menu'); await btn('Crea il menu').click(); await p.locator('#giorno6').waitFor(); await p.getByText('gallette di riso al posto di pane').first().waitFor();
      assert.equal(await p.locator('main').getByText(/(^|[ ,:])pasta \d/).count(), 0); await foto('menu');
    });
    await passo('cambio di un piatto', async () => {
      const piatto = p.locator('#giorno0 .piatto', { hasText: /Mela|Banana/ }), prima = await piatto.locator('b').innerText(); await piatto.click(); const alt = p.locator('dialog .piatto:not([disabled])'); for (let k = 0; k < await alt.count(); k++) assert.match(await alt.nth(k).innerText(), /alla scelta attuale|non disponibile/); await p.locator('dialog .piatto', { hasText: 'scelta attuale)' }).getByText(/^\d+ kcal/).waitFor(); await foto('alternative'); await alt.first().click();
      assert.notEqual(await p.locator('#giorno0 .piatto', { hasText: /Mela|Banana/ }).locator('b').innerText(), prima);
    });
    await passo('evento: menu da aggiornare, pasto fuori', async () => {
      await scheda('Eventi'); await btn('Aggiungi un evento').click(); await p.getByLabel('Cosa').fill('Pizza'); await p.getByLabel('Come cambia il menu').selectOption('ospiti'); assert.ok(await p.getByLabel(/^Quanti ospiti/).isVisible()); await p.getByLabel('Come cambia il menu').selectOption('fuori'); assert.ok(!await p.getByLabel(/^Quanti ospiti/).isVisible()); await p.getByLabel('Cena', { exact: true }).uncheck(); await btn('Salva').click(); assert.ok(await p.evaluate(() => { const m = document.getElementById('messaggio'), r = m.getBoundingClientRect(); return /almeno un pasto/.test(m.textContent) && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === m; }), 'messaggio coperto'); if (FOTO) await p.screenshot({ path: `${FOTO}/messaggio.png` }); await p.getByLabel('Cena', { exact: true }).check(); await p.getByLabel('Da aggiungere alla spesa').fill('torta'); await foto('evento'); await btn('Salva').click();
      await scheda('Menu'); await p.getByText('Menu non aggiornato').waitFor(); await btn('Rigenera').click(); assert.equal(await p.getByText('Menu non aggiornato').count(), 0); await p.getByText('Fuori: Lia').waitFor();
      await p.getByText('Fuori: Lia').click(); await btn('Aggiungi Big Mac').click(); await p.locator('dialog').getByText('Allergeni non verificati').first().waitFor(); await p.locator('dialog').getByText('Totale: 544 kcal').waitFor(); assert.equal(await p.getByRole('link', { name: 'Tabella ufficiale degli allergeni' }).getAttribute('href'), 'https://www.mcdonalds.it/allergeni'); await foto('mc'); await btn('Salva').click();
      await p.getByText("McDonald's: Big Mac").waitFor(); assert.equal(await p.getByText('Menu non aggiornato').count(), 0); await p.getByText('Fuori: Lia').scrollIntoViewIfNeeded(); await foto('mc-menu');
    });
    await passo('pranzo rapido da McDonald\'s, in due giorni e ritorno al piano', async () => {
      const n = await btn("Pranzo da McDonald's").count(); assert.ok(n >= 2 && n <= 5, String(n)); await p.locator('#giorno1').getByRole('button', { name: "Pranzo da McDonald's" }).click(); await p.locator('dialog').getByLabel('Mer').check(); await foto('rapido');
      await p.locator('dialog .piatto', { hasText: 'Double Cheeseburger' }).click();
      for (const g of [1, 2]) await p.locator('#giorno' + g).getByText("McDonald's: Double Cheeseburger, Patatine piccole").waitFor();
      assert.equal(await p.getByText('Menu non aggiornato').count(), 0); await p.locator('#giorno1 h3', { hasText: 'Pranzo' }).scrollIntoViewIfNeeded(); await foto('rapido-menu');
      for (const g of [1, 2]) { await p.locator('#giorno' + g + ' .piatto', { hasText: 'Double Cheeseburger' }).click(); await btn('Torna al piatto del piano').click(); }
      assert.equal(await btn("Pranzo da McDonald's").count(), n);
    });
    await passo('spesa: spunta conservata, sposta tra i freschi, aggiunta a mano', async () => {
      await scheda('Spesa'); await p.getByText('torta (Pizza)').waitFor(); await p.getByLabel(/^riso/).check(); await p.getByLabel('Altro da comprare').fill('detersivo'); await btn('Aggiungi').click(); await foto('spesa');
      await p.reload(); await scheda('Spesa'); assert.ok(await p.getByLabel(/^riso/).isChecked()); await p.getByText('detersivo').waitFor();
      await p.locator('#settimana').getByLabel('Settimana successiva').click(); await scheda('Menu'); await btn('Crea il menu').click(); await scheda('Spesa'); assert.ok(await p.getByLabel(/^riso/).isChecked(), 'scorta non ricordata'); await p.locator('#settimana').getByLabel('Settimana precedente').click();
      await p.getByLabel("Sposta riso in un'altra spesa").click(); await btn('Freschi').click(); assert.equal(await p.getByRole('heading', { name: 'Scorte del mese' }).locator('..').getByText('riso', { exact: true }).count(), 0);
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
      await scheda('Persone'); await btn('Modifica').first().click(); await p.getByLabel('Pesce', { exact: true }).check(); await btn('Salva').click(); await scheda('Menu'); await btn('Rigenera').click(); await p.locator('.avviso .vai, .avviso summary').first().waitFor({ state: 'attached' }); const det = p.locator('.avviso summary').first(); if (await det.count()) await det.click(); await p.locator('.avviso .vai').first().scrollIntoViewIfNeeded(); await p.getByText(/pesce 0 volte.*Nel menu non c'è un piatto da cambiare/).waitFor(); await foto('avvisi'); await p.locator('.avviso .vai').first().click(); await p.locator('dialog h2', { hasText: 'Cambia' }).waitFor(); await btn('Chiudi').click(); if (await p.locator('.avviso .vai').count()) assert.ok(await p.locator('main').getByText(/^Proposta: |^Da sapere: |^Da sistemare: /).count()); await p.getByText('Sostituzioni proposte', { exact: true }).waitFor(); assert.equal(await p.getByText('Da sistemare').count(), 0); await foto('proposte');
      await p.locator('.piatto', { has: p.locator('.proposta') }).first().click(); assert.ok(await p.locator('dialog .piatto:not([disabled])').count() >= 2); await p.locator('dialog').getByText(/kcal, proteine/).first().waitFor(); await foto('scelte'); await btn('Chiudi').click(); await scheda('Spesa'); await p.evaluate(() => scrollTo(0, [...document.querySelectorAll('h2')].find(x => /Scorte/.test(x.textContent)).offsetTop - 20)); await foto('scorte');
    });
    assert.deepEqual(errori, []); console.log('Tutto superato');
  } catch (e) { console.error('FALLITO', e, errori); process.exitCode = 1; } finally { srv.kill(); await b.close(); }
})();
