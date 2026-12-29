# Piano alimentare

Web app in JavaScript senza dipendenze ne' build. Interfaccia e codice in italiano.

## Regole
- Il repository e' PUBBLICO: mai inserire piani veri, nomi o backup (dati sanitari). Solo i piani inventati di `js/esempio.js`.
- Si usano prima opzioni e scambi del piano. Solo per alimenti esclusi o non graditi l'app propone sostituzioni fuori dal piano (`js/sostituti.js`, `scambi[].proposta`, `altroGiorno`): scelta dell'utente, vanno mostrate come proposte tra cui scegliere, non come errori, ma sempre segnalate e con quantita' da far confermare. Un pasto fuori non viene compensato.
- Le allergie sono un vincolo assoluto e, nel dubbio, escludono. Sono controllate due volte: nella generazione (`variantiDi`) e in `verifica`, che ricontrolla il menu a ogni visualizzazione.
- Allergie libere e gusti passano sempre da `separa` (`js/gusti.js`, anche in `normalizza`): il 29/12/2026 "Peperoni aglio" senza virgola non escludeva nulla. Le scritte non riconosciute si segnalano nella scheda della persona, mai in silenzio.
- Un alimento non gradito pesa piu' delle frequenze del piano: si sostituisce e lo scostamento si segnala come nota.
- Valori nutrizionali: `js/nutrienti.js` e' generato da `strumenti/nutrienti.js` dalle schede ufficiali CREA (elenco in `strumenti/voci-crea.txt`) e, solo dove mancano, da USDA SR28; mai inserire valori a memoria o da tabelle riassunte da un'AI (il 28/12/2026 dei PDF "CREA" cosi' fatti avevano codici e valori sbagliati). Carboidrati sempre senza fibra: CREA li da' cosi', a USDA la fibra viene tolta. CREA consente la riproduzione solo citando la fonte: non togliere la citazione dall'app e dal README. Niente piatti di pasta o riso pronti: nei piani il peso e' a crudo. Incorporati e non richiesti online: funzionano senza rete e non fanno uscire dati. Se manca un dato `js/confronto.js` risponde null e l'app lo dichiara ("confronto non disponibile", "quantita' da definire").
- McDonald's: `js/mcdonalds.js` (valori ufficiali italiani con data e pagina) e `js/fuori.js`. L'ordine sta in `evento.ordini["idPersona|pasto"]`, non entra in `firma`, non modifica gli altri pasti. mcdonalds.it rifiuta i programmi automatici: non aggirarlo. Valori presi solo dalle schede ufficiali; i PDF riassunti da un'AI forniti il 28/12/2026 erano sbagliati su dolci, bevande e McCafe'. Allergeni assenti = "non verificati", mai "adatto".
- "Pranzo da McDonald's" (feriali): crea un evento `rapido: true` per persona e giorno con un ordine di `MENU_RAPIDI`. Gli eventi rapidi non entrano in `firma`: il menu gia' fatto resta com'e' e la spesa toglie i pasti saltati.
- Il primo numero in `firma` (motore.js) va aumentato quando cambiano `js/nutrienti.js` o il calcolo del menu: cosi' chi ha un menu salvato vede "Rigenera".
- Ogni avviso di `verifica` che riguarda dei piatti ha `posti` (dove intervenire) e `segno`: l'app mostra il pulsante che apre il piatto e lo stesso segno nel giorno. Niente avvisi senza indicare dove agire.
- Lattosio (intolleranza) e latte (allergia) sono distinti: i prodotti "senza lattosio" vanno bene solo per il primo.
- Piani senza quantita' (`qta: null`, anche nelle tabelle di scambio): non si stimano grammi. Il menu mostra solo il nome, la spesa conta le porzioni (`q.porzioni`). Intervalli ("4-5"): `qta` e' il massimo (spesa), `qtaMin` il minimo, i valori nutrizionali usano la media.
- Spesa in tre posti (`postoDi`): freschi, settimana, scorte del mese. Le spunte delle scorte (`stato.scorte`) valgono per tutte le settimane; le quantita' si arrotondano solo a schermo.
- I dati importati passano sempre da `h()` come testo, mai da innerHTML.
- Nei testi usare il trattino corto "-", mai quello lungo.

## Struttura
- `js/testo.js`: confronto dei nomi (singolare/plurale, accenti). `js/alimenti.js`: allergeni, gruppi, reparti, freschi.
- `js/formato.js`: formato del piano, controllo e richiesta da copiare in chat (`RICHIESTA`).
- `js/motore.js`: menu (ricerca casuale con seme, quindi ripetibile), controllo finale, cotture da unire.
- Nomi al singolare ("pisello"): `comune` in `js/abbinamenti.js` li mostra al plurale senza toccare i dati salvati, quindi menu e spunte restano validi. Dal 29/12/2026 `RICHIESTA` chiede i nomi come in una lista della spesa.
- `js/abbinamenti.js`: dagli alimenti sciolti al piatto. Tabella `COPPIE` (carboidrato x secondo, da -2 a 2), verdure di stagione, alimenti concreti per le voci generiche (`concreti`), nome del piatto (`componi`).
- `js/spesa.js`: liste. `js/stato.js`: forma, controllo e salvataggio sul dispositivo. `js/app.js`: viste. `js/elementi.js`: elementi comuni della pagina.
- `js/casa.js`: accesso, inviti, chi puo' fare cosa (solo per l'interfaccia: i permessi veri sono in `firestore.rules`). `js/nuvola.js`: unico file che parla con Firebase. `js/documenti.js`: da stato a documenti e ritorno, solo calcoli. `js/configurazione.js`: progetto Firebase (valori pubblici).
- `js/firebase/`: librerie ufficiali copiate da `strumenti/firebase.js <versione>`, non modificare a mano. Si caricano solo quando si usa la casa condivisa.

## Interfaccia
- Menu: un giorno alla volta, scelto dalla striscia nella testata (pallino = piatto adattato, barra rossa = da sistemare), oppure "Tutta la settimana" in forma compatta. Gli avvisi gravi sono sempre aperti; note e sostituzioni stanno in una riga richiudibile.
- Spesa: liste richiudibili con avanzamento; si aprono da sole la prima incompleta e quella da comprare oggi.
- Finestre: i pulsanti finali (`.fondo`, messo da `apri`) restano visibili. Nelle alternative i valori stanno in una tabellina con sotto la differenza dalla scelta attuale.
- La CSP vieta stili in linea: solo classi in `style.css`. Comandi alti almeno 44 px (la prova nel browser lo controlla), nessuno scorrimento laterale a 360 px, tema chiaro e scuro.

- Aggiornamenti: quando il service worker nuovo prende il controllo di una pagina gia' aperta compare "Nuova versione pronta" con "Aggiorna" (`#novita`, fuori da `#vista`). Mai ricaricare da soli: si perderebbe cio' che si sta scrivendo.

## Concetti del piano
- Voci con lo stesso giorno, pasto e componente sono alternative; componenti diversi si mangiano insieme.
- `giorno: null` vale per tutti i giorni; una voce del giorno specifico ha la precedenza.
- Le giornate si spostano intere (mai il singolo pasto), solo fra i giorni assegnati a quel piano.
- Con piu' piani per la stessa persona vale la frequenza piu' stretta; i piani senza menu (sole regole) valgono sempre.

## Abbinamenti
- Molti piani veri sono soli elenchi (un carboidrato, un secondo, "verdura"). Il menu li combina con criteri di cucina, non nutrizionali: non cambiano quantita', frequenze o allergie, che pesano molto di piu' in `PESI`.
- Una voce generica ("verdura", "pesce", "carne magra", "frutta fresca") diventa un alimento preciso: stessa quantita' e stessi gruppi del piano, controllato per allergie e gusti, scritto in `voce.scelti`. Non e' una sostituzione (`fuoriPiano` e' falso) ma nella finestra si dice che l'alimento lo propone l'app. La voce generica resta in fondo alle scelte.
- Il mese usato per la stagione e' salvato in `menu.mese`.
- Nomi di componente "opzione N" sono alternative scritte male: `unisciOpzioni` le riunisce all'importazione (e nei piani gia' salvati) e lo segnala nei dubbi.
- Opzioni con nel nome "occasionalmente" o "prima delle partite" (`OCCASIONALE`) si scelgono solo a mano.
- "pasto libero" non e' un alimento: si conta con i pasti fuori casa ed e' sempre una nota. In un giorno preciso e' un'opzione `libero: true` senza ingredienti: niente spesa ne' calorie, e se il nome suggerisce cibi vietati a quella persona si mostra solo "Pasto libero".
- Piani su piu' settimane: i piatti delle settimane sono alternative dello stesso giorno (scelta dell'utente, 29/12/2026), unite all'importazione da `unisciSettimane`; non si alternano per calendario.
- `generaMenu` deve restare sotto i 3-4 secondi con due piani da 150 alimenti: `costoPersona` usa contatori riusati apposta.

## Quantita' indicative (`js/fabbisogno.js`, `js/tabelle.js`)
- Solo per gli ingredienti senza quantita' nel piano, e solo se la persona ha sesso, anno di nascita e attivita'. Se il piano scrive una quantita' vale quella. A schermo hanno sempre "circa".
- Fonti, copiate a mano dai documenti ufficiali: energia EFSA (tabella riassuntiva, PAL 1.4/1.6/1.8), con altezza e peso le equazioni di Henry 2005 (tabella 15, quelle usate da EFSA), soglie di peso basso OMS 2007 (-1 DS) e 18,5 per gli adulti, porzioni CREA Linee guida 2018 (tabelle 9.1, 9.2 per eta', 9.3). Mai valori a memoria.
- `calibra`: le porzioni standard da sole restano sotto il fabbisogno, quindi carboidrati e secondi si scostano (x0,75-1,6; i secondi la meta') finche' la media della settimana arriva a `traguardo`. Se il piano scrive la maggior parte delle quantita' non si tara nulla.
- Scelte dell'app, non delle fonti: obiettivo +/-300 kcal, "rimettersi in forma" -5%, minimo 1500 kcal, limiti di `calibra`, `SIMILE` (alimento simile quando manca il dato, solo per il conto).
- Minorenni: mai sotto la porzione CREA della loro eta', "dimagrire" non riduce nulla, "rimettersi in forma" (indicazione del dietologo, chiesta dall'utente) toglie il 5% solo con altezza e peso noti e non bassi (`riduzioneNegata`), niente calorie ne' peso a schermo. Non togliere queste protezioni.
- Il menu non dipende da questi dati (esclusi da `firma`).

## Menu di base (`js/base.js`)
- Per chi non ha un piano, chiesto dall'utente il 29/12/2026: un piano `base: true` con porzioni e frequenze della tabella 9.1 del CREA (pagine 130-133), pane e olio secondo il fabbisogno. Mai valori a memoria.
- Solo adulti sani che mantengono il peso: `baseNegata` esclude chi ha fino a 18 anni, obiettivi diversi e peso basso. La dichiarazione su malattie, gravidanza e disturbi alimentari e' obbligatoria e non viene salvata. Non togliere queste protezioni.
- Caricare il piano di un professionista lo sostituisce. `base` lo assegna solo l'app: `validaPiano` lo scarta dai piani importati.

## Calorie nel menu (`js/calorie.js`)
- Per pasto e per giorno, mai per piatto (scelta dell'utente). Usano `energia`, quindi anche `SIMILE`: sempre "circa", o "almeno" se manca un dato; se mancano troppi dati non si scrive nulla.
- Solo adulti con anno di nascita noto e non `riservato` (`calorieVisibili`): di chi non si conosce l'eta' non si mostrano, potrebbe essere minorenne. Non togliere questa protezione.
- Un pasto fuori casa conta solo se c'e' un ordine McDonald's.

## Casa condivisa
- `registra()` in casa invia solo le differenze (`differenze`) fra lo stato e cio' che era stato letto (`base`): mai riscrivere documenti interi, un altro telefono puo' averli cambiati. Un giorno di menu di una persona, l'impronta e una spunta si scrivono interi (`intero`).
- Le novita' in arrivo aspettano (`occupato`) se c'e' una finestra aperta o un testo iniziato: le finestre tengono riferimenti allo stato, che `arriva` sostituisce.
- `p.riservato`: persona di cui non si leggono piano e misure. `aggiornato` non ne confronta il piano; le sue porzioni indicative vengono da `menu.persone.<id>.porzioni` (`stimeCondivise`), che non contengono peso, eta' o obiettivo.
- Firestore rimescola l'ordine dei campi: confronti e impronte passano da forme ordinate (`canonico`, `ordina`). Gli elenchi si ordinano per id.
- L'accesso usa la finestra (popup), non il redirect: su GitHub Pages il redirect non funziona perche' il dominio di accesso e' diverso.
- Casa vuota: si invita un responsabile senza persona (`personaId: ''`), che carica i dati del suo telefono ("Caricali nella casa") e poi dice chi e' (`chiSei`). Lo stesso riquadro serve dopo un ripristino con altri id.
- All'uscita, o se si viene tolti dalla casa, la copia dei dati sul telefono viene cancellata.
- Novita' nelle regole: vanno incollate di nuovo a mano nella console Firebase, altrimenti in rete restano le vecchie.

## Prove
- Prima di ogni commit: `npm run versione` se e' cambiato un file dell'app, poi `npm test`, `npm run test:pagina`, `npm run test:casa` (tre telefoni sull'emulatore, accesso finto) e, se cambiano le regole, `npm run test:regole`.

## Fasi
1. Fatta: importazione tramite chat, profili, eventi, menu, spesa, dati locali.
2. Fatta: accesso Google e sincronizzazione con Firestore (progetto `piano-alimentare-cc996`). Senza accesso l'app resta locale come prima. Decisioni dell'utente:
   - Dati divisi per "casa": persone, piani, menu, eventi, spesa e scorte propri. Le regole Firestore impediscono la lettura fra case diverse.
   - Un responsabile per casa gestisce i piani; un amministratore e' membro di tutte le case e passa dall'una all'altra.
   - Nessuno mangia regolarmente in due case. Per l'ospite occasionale di un'altra casa serve un invito (DA FARE; per ora si usano gli eventi "ospiti" e "fuori"): toglie il pasto nella sua casa e lo aggiunge nell'altra, copiando solo porzioni e alimenti da evitare di quel pasto, non il piano.
   - Email dei membri solo in Firebase, mai nel repository.
   - Permessi (`firestore.rules`, prova `npm run test:regole`): amministratore = documento `admin/<uid>` creato solo dalla console; `responsabile` e `membro` in `case/<c>/membri/<uid>`, collegati a una persona. Si entra solo con un invito monouso che scade.
   - Il menu lo crea e lo rigenera solo il responsabile (o l'amministratore); il membro cambia solo i propri piatti. Se cambia gusti o allergie, l'app deve dire di chiedere al responsabile di rigenerare.
   - Il membro gestisce spesa, eventi, i propri gusti, allergie e misure; vede ma non cambia il proprio piano e obiettivo; non cancella persone e non invita. Piano, misure e obiettivo degli altri li vede solo se la persona ha attivato `condiviso`, che nessun altro puo' attivare al suo posto.
   - Nome, gusti, allergie e menu li vede tutta la casa: servono a chi cucina.
   - Le regole vanno incollate a mano nella console Firebase: il repository non le pubblica.
3. Fatta: pubblicazione su GitHub Pages dal ramo `main` (https://iccegit.github.io/piano-alimentare/). Ogni push su `main` va online.
