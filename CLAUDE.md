# Piano alimentare

Web app in JavaScript senza dipendenze ne' build. Interfaccia e codice in italiano.

## Regole
- Il repository e' PUBBLICO: mai inserire piani veri, nomi o backup (dati sanitari). Solo i piani inventati di `js/esempio.js`.
- L'app non inventa: quantita' e sostituzioni vengono solo da opzioni e tabelle di scambio del piano. Se nessuna scelta e' compatibile il pasto resta scoperto e si rimanda al professionista. Un pasto fuori non viene compensato.
- Le allergie sono un vincolo assoluto e, nel dubbio, escludono. Sono controllate due volte: nella generazione (`variantiDi`) e in `verifica`, che ricontrolla il menu a ogni visualizzazione.
- I gusti cedono al piano: un alimento non gradito resta, con avviso, se non c'e' alternativa.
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
