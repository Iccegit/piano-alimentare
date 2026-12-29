# Piano alimentare

Web app per telefono. Dai piani alimentari già scritti da un professionista propone un menu settimanale comune e prepara le liste della spesa.

**Non è uno strumento medico.** Non crea diete: usa opzioni, scambi e frequenze scritti nei piani. A un adulto sano che non ha un piano può proporre un menu di base con porzioni e frequenze delle Linee guida CREA 2018: indicazioni generali, non una dieta. Per gli alimenti esclusi o non graditi propone sostituzioni, segnalate e da far confermare al professionista. In caso di allergia vanno sempre controllate le etichette.

## Uso
1. **Persone**: nome, allergie, preferenze. Poi "Carica un piano": copia la richiesta, incollala in una chat di Claude con il PDF o la foto (senza dati anagrafici), apri nell'app il file che ti prepara (o incolla la risposta) e confrontala con l'originale.
2. **Eventi**: cene fuori, ospiti, feste e cose da comprare.
3. **Menu**: crea la proposta; se il piano elenca solo alimenti sciolti, l'app li abbina in piatti e sceglie verdura e frutta di stagione. Scegli il giorno dalla striscia in alto e tocca un piatto per vedere le alternative con i loro valori nutrizionali.
4. **Spesa**: scorte del mese, lista settimanale e liste dei freschi nei giorni scelti (di base ogni 3 giorni).

Di base i dati restano sul dispositivo. Dopo la prima apertura funziona anche senza rete.

## Più telefoni
Con "Usa su più telefoni" (sezione Persone) si entra con un account Google in una casa condivisa: menu, spesa ed eventi sono gli stessi per tutti. Si entra solo con un invito personale, valido una volta. I dati stanno su Firebase (Google) e li possono leggere solo i membri della casa e l'amministratore; piano e misure di ognuno li vedono la persona stessa e chi gestisce la casa. Le regole di accesso sono in `firestore.rules`.

## Valori nutrizionali
Il confronto delle alternative usa le Tabelle di Composizione degli Alimenti del CREA Centro di ricerca Alimenti e Nutrizione, aggiornamento 2019 (https://www.alimentinutrizione.it, https://www.crea.gov.it/alimenti-e-nutrizione). Per le poche voci assenti usa USDA National Nutrient Database for Standard Reference, Release 28 (2015), di pubblico dominio. I dati sono incorporati nell'app; accanto a ogni voce di `js/nutrienti.js` ci sono fonte e codice. Sono valori medi di prodotti crudi o secchi: servono a orientarsi, non a prescrivere.

Se il piano non scrive le quantità, con sesso, anno di nascita, stile di vita, obiettivo e, se vuoi, altezza e peso l'app propone quantità indicative ("circa"). Fonti: fabbisogno di energia EFSA, equazioni di Henry 2005, curve di crescita OMS e porzioni CREA, Linee guida 2018. Non sono prescrizioni.

Per i pasti da McDonald's (evento "Si mangia fuori") l'app usa i valori per porzione pubblicati su mcdonalds.it, con data di rilevazione in `js/mcdonalds.js`. Gli allergeni non sono inclusi. Progetto non affiliato a McDonald's.

## Sviluppo
Nessuna dipendenza e nessuna build. `npm run avvia` (http://localhost:8080), `npm test`, `npm run test:pagina` e `npm run test:casa` (richiedono Playwright), `npm run test:regole` (richiede Java). In `js/firebase` ci sono le librerie ufficiali di Firebase (Google LLC, licenza Apache-2.0).
