# Piano alimentare

Web app in JavaScript senza dipendenze ne' build. Interfaccia e codice in italiano.

## Regole
- Il repository e' PUBBLICO: mai inserire piani veri, nomi o backup (dati sanitari). Solo i piani inventati di `js/esempio.js`.
- Si usano prima opzioni e scambi del piano. Solo per alimenti esclusi o non graditi l'app propone sostituzioni fuori dal piano (`js/sostituti.js`, `scambi[].proposta`, `altroGiorno`): scelta dell'utente, vanno mostrate come proposte tra cui scegliere, non come errori, ma sempre segnalate e con quantita' da far confermare. Un pasto fuori non viene compensato.
- Le allergie sono un vincolo assoluto e, nel dubbio, escludono. Sono controllate due volte: nella generazione (`variantiDi`) e in `verifica`, che ricontrolla il menu a ogni visualizzazione.
- Un alimento non gradito pesa piu' delle frequenze del piano: si sostituisce e lo scostamento si segnala come nota.
- Lattosio (intolleranza) e latte (allergia) sono distinti: i prodotti "senza lattosio" vanno bene solo per il primo.
- Spesa in tre posti (`postoDi`): freschi, settimana, scorte del mese. Le spunte delle scorte (`stato.scorte`) valgono per tutte le settimane; le quantita' si arrotondano solo a schermo.
- I dati importati passano sempre da `h()` come testo, mai da innerHTML.
- Nei testi usare il trattino corto "-", mai quello lungo.

## Struttura
- `js/testo.js`: confronto dei nomi (singolare/plurale, accenti). `js/alimenti.js`: allergeni, gruppi, reparti, freschi.
- `js/formato.js`: formato del piano, controllo e richiesta da copiare in chat (`RICHIESTA`).
- `js/motore.js`: menu (ricerca casuale con seme, quindi ripetibile), controllo finale, cotture da unire.
- `js/spesa.js`: liste. `js/stato.js`: salvataggio, unico file da cambiare per la sincronizzazione. `js/app.js`: interfaccia.

## Concetti del piano
- Voci con lo stesso giorno, pasto e componente sono alternative; componenti diversi si mangiano insieme.
- `giorno: null` vale per tutti i giorni; una voce del giorno specifico ha la precedenza.
- Le giornate si spostano intere (mai il singolo pasto), solo fra i giorni assegnati a quel piano.
- Con piu' piani per la stessa persona vale la frequenza piu' stretta; i piani senza menu (sole regole) valgono sempre.

## Prove
- Prima di ogni commit: `npm run versione` se e' cambiato un file dell'app, poi `npm test` e `npm run test:pagina`.

## Fasi
1. Fatta: importazione tramite chat, profili, eventi, menu, spesa, dati locali.
2. Da fare: login e sincronizzazione con Firestore (progetto Firebase dedicato, accesso solo ai membri autorizzati).
3. Da fare: pubblicazione online.
