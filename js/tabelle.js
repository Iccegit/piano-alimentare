// Dati ufficiali per stimare le quantita' che un piano non scrive. Valori copiati dalle fonti: non correggerli a memoria.
export const FONTE_ENERGIA = 'EFSA, valori dietetici di riferimento, fabbisogno medio di energia (2013, tabella riassuntiva 2017)';
export const FONTE_PORZIONI = 'CREA, Linee guida per una sana alimentazione, revisione 2018, tabelle 9.1, 9.2 e 9.3';

/** Attivita' (PAL) delle colonne di ENERGIA. EFSA non da' 1.4 fra 10 e 17 anni: li' manca (null). */
export const PAL = [1.4, 1.6, 1.8];
/** [da eta', a eta', MJ al giorno per PAL]. Sotto i 4 e sopra i 79 anni EFSA non da' questi valori. */
export const ENERGIA = {
  m: [[4, 4, [5.3, 6.0, 6.8]], [5, 5, [5.6, 6.4, 7.2]], [6, 6, [5.9, 6.7, 7.6]], [7, 7, [6.3, 7.2, 8.1]], [8, 8, [6.7, 7.6, 8.6]], [9, 9, [7.0, 8.1, 9.1]],
    [10, 10, [null, 8.1, 9.1]], [11, 11, [null, 8.5, 9.6]], [12, 12, [null, 9.1, 10.2]], [13, 13, [null, 9.8, 11.0]], [14, 14, [null, 10.5, 11.8]], [15, 15, [null, 11.3, 12.7]], [16, 16, [null, 11.9, 13.4]], [17, 17, [null, 12.3, 13.8]],
    [18, 29, [9.8, 11.2, 12.6]], [30, 39, [9.5, 10.8, 12.2]], [40, 49, [9.3, 10.7, 12.0]], [50, 59, [9.2, 10.5, 11.9]], [60, 69, [8.4, 9.6, 10.9]], [70, 79, [8.3, 9.5, 10.7]]],
  f: [[4, 4, [4.9, 5.6, 6.3]], [5, 5, [5.2, 5.9, 6.7]], [6, 6, [5.5, 6.3, 7.1]], [7, 7, [5.8, 6.7, 7.5]], [8, 8, [6.2, 7.1, 7.9]], [9, 9, [6.6, 7.5, 8.4]],
    [10, 10, [null, 7.6, 8.6]], [11, 11, [null, 8.0, 9.0]], [12, 12, [null, 8.4, 9.4]], [13, 13, [null, 8.8, 9.9]], [14, 14, [null, 9.1, 10.2]], [15, 15, [null, 9.3, 10.5]], [16, 16, [null, 9.5, 10.6]], [17, 17, [null, 9.5, 10.7]],
    [18, 29, [7.9, 9.0, 10.1]], [30, 39, [7.6, 8.7, 9.8]], [40, 49, [7.5, 8.6, 9.7]], [50, 59, [7.5, 8.5, 9.6]], [60, 69, [6.8, 7.8, 8.8]], [70, 79, [6.8, 7.7, 8.7]]],
};
export const KCAL_PER_MJ = 238.83;
export const FONTE_BASALE = 'Henry 2005 (Public Health Nutrition 8, tabella 15), le equazioni usate da EFSA';
/** Metabolismo basale in MJ al giorno: [eta' massima, a, b, c] per a * peso (kg) + b * altezza (m) + c. Dai 4 anni. */
export const BASALE = {
  m: [[9, 0.0632, 1.31, 1.28], [17, 0.0651, 1.11, 1.25], [29, 0.0600, 1.31, 0.473], [59, 0.0476, 2.26, -0.574], [120, 0.0478, 2.26, -1.07]],
  f: [[9, 0.0666, 0.878, 1.46], [17, 0.0393, 1.04, 1.93], [29, 0.0433, 2.57, -1.18], [59, 0.0342, 2.10, -0.0486], [120, 0.0356, 1.76, 0.0448]],
};
/** Indice di massa corporea a -1 deviazione standard, a meta' di ogni anno d'eta' da 5 a 18 (OMS, curve di crescita 2007). */
export const IMC_BASSO = {
  m: [14.060, 14.136, 14.295, 14.503, 14.763, 15.106, 15.539, 16.063, 16.679, 17.329, 17.954, 18.524, 19.022, 19.442],
  f: [13.869, 13.879, 14.007, 14.264, 14.625, 15.076, 15.637, 16.282, 16.934, 17.516, 17.976, 18.297, 18.499, 18.630],
};

/** Porzioni in grammi (o unita' indicata): [adulti, 4-6, 7-10, 11-14, 15-17 anni]. null = la fonte non la indica: dagli 11 anni vale quella degli adulti. */
export const PORZIONI = {
  pasta: [80, 50, 70, 100, 100], pastafresca: [100, null, null, null, null], ripiena: [125, null, null, null, null], gnocchi: [150, null, null, null, null],
  patate: [200, 100, 150, 200, 200], pane: [50, 40, 50, 50, 50], secco: [30, null, null, null, null], cereali: [30, 30, 40, 40, 50],
  carne: [100, 45, 80, 100, 100], affettati: [50, null, null, null, null], pesce: [150, 60, 80, 150, 150], conserva: [50, null, null, null, null],
  uova: [1, 1, 1, 1, 1, 'pz'], legumi: [150, 60, 90, 120, 120], legumisecchi: [50, 20, 30, 40, 40], soia: [100, null, null, null, null],
  fresco: [100, 40, 70, 100, 100], stagionato: [50, 20, 30, 50, 50],
  verdura: [200, 120, 150, 200, 200], insalata: [80, 40, 50, 50, 50], frutta: [150, 80, 100, 120, 150], essiccata: [30, null, null, null, null], guscio: [30, 20, 30, 30, 50],
  latte: [125, 200, 200, 200, 200, 'ml'], yogurt: [125, 125, 125, 125, 125], olio: [10, 10, 10, 10, 10, 'ml'], burro: [10, null, null, null, null], miele: [20, 10, 25, 40, 40], cioccolato: [30, 10, 25, 40, 40], crema: [15, null, null, null, null],
};
