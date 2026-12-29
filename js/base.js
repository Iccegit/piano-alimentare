// Menu di base per chi non ha un piano: alimenti comuni, con porzioni e frequenze delle Linee guida CREA per gli adulti.
// Non e' una dieta. Le quantita' mancanti le stima fabbisogno.js, allergie e gusti li applica il motore come per ogni piano.
import { minorenne, profiloCompleto, pesoBasso, traguardo } from './fabbisogno.js';

export const FONTE_BASE = 'CREA, Linee guida per una sana alimentazione, revisione 2018, tabella 9.1';

/** Perche' il menu di base non si puo' proporre a questa persona, o null. */
export function baseNegata(p) {
  if (!profiloCompleto(p)) return 'profilo';
  if (minorenne(p)) return 'minorenne';
  if (p.obiettivo && p.obiettivo !== 'mantenere') return 'obiettivo';
  return pesoBasso(p) ? 'basso' : null;
}

const a = (alimento, gruppi = '', altro = {}) => ({ alimento, qta: null, gruppi: gruppi ? gruppi.split(',') : [], ...altro });
const o = (nome, ...ingredienti) => ({ nome, ingredienti });
const soli = lista => lista.map(i => o(i.alimento, i));
// Una tazza da 250 ml: due delle tre porzioni di latte e yogurt della giornata. La terza e' a merenda.
const latte = a('latte', 'latticini', { qta: 250, unita: 'ml', allergeni: ['latte'] }), yogurt = a('yogurt bianco', 'latticini', { allergeni: ['latte'] });
const pane = a('pane', 'cereali', { allergeni: ['glutine'] }), fette = a('fette biscottate', 'cereali,sostituti del pane', { allergeni: ['glutine'] }), avena = a("fiocchi d'avena", 'cereali,cereali da colazione', { allergeni: ['glutine'] }), mais = a('cornflakes', 'cereali,cereali da colazione');
const marmellata = a('marmellata'), frutta = a('frutta fresca', 'frutta'), noci = a('noci', 'frutta secca', { allergeni: ['guscio'] }), mandorle = a('mandorle', 'frutta secca', { allergeni: ['guscio'] });
const SECONDI = [
  a('petto di pollo', 'carne bianca'), a('tacchino', 'carne bianca'), a('carne rossa magra', 'carne rossa'),
  a('pesce', 'pesce', { allergeni: ['pesce'] }), a('pesce azzurro', 'pesce', { allergeni: ['pesce'] }), a('salmone', 'pesce', { allergeni: ['pesce'] }), a('tonno in scatola al naturale', 'pesce,pesce conservato', { allergeni: ['pesce'] }),
  // Due uova in un pasto sono due porzioni.
  a('uova', 'uova', { qta: 2, unita: 'pz', allergeni: ['uova'] }),
  a('ceci in scatola', 'legumi'), a('lenticchie in scatola', 'legumi'), a('fagioli in scatola', 'legumi'), a('piselli', 'legumi'),
  a('mozzarella', 'formaggi', { allergeni: ['latte'] }), a('ricotta', 'formaggi', { allergeni: ['latte'] }), a('parmigiano', 'formaggi', { allergeni: ['latte'] }),
];
const contorno = pasto => ({ pasto, componente: 'contorno', opzioni: soli([a('verdura', 'verdura')]) }), olio = (pasto, qta) => ({ pasto, componente: 'condimento', opzioni: soli([a('olio extravergine di oliva', '', { qta, unita: 'ml' })]) });

/** Le colonne della tabella (1500, 2000, 2500 kcal) differiscono soprattutto per pane e olio: si usa la piu' vicina. Cucchiai d'olio al giorno: 2, 3 o 4. */
export function menuBase(p) {
  const k = traguardo(p) || 2000, livello = k < 1750 ? 0 : k < 2250 ? 1 : 2, ml = [10, 15, 20][livello];
  return {
    nome: 'Menu di base (non è una dieta)',
    menu: [
      { pasto: 'colazione', opzioni: [o('Latte, pane e marmellata', latte, pane, marmellata), o("Latte e fiocchi d'avena", latte, avena), o('Latte e cornflakes', latte, mais), o('Latte, fette biscottate e marmellata', latte, fette, marmellata), o("Yogurt con fiocchi d'avena e frutta", yogurt, avena, frutta), o('Yogurt, pane e marmellata', yogurt, pane, marmellata)] },
      { pasto: 'spuntino', opzioni: livello === 2 ? [o('Pane e frutta', pane, frutta)] : soli([frutta]) },
      { pasto: 'pranzo', componente: 'primo', opzioni: soli([a('pasta', 'cereali', { allergeni: ['glutine'] }), a('riso', 'cereali'), a('farro', 'cereali', { allergeni: ['glutine'] }), a('orzo', 'cereali', { allergeni: ['glutine'] })]) },
      { pasto: 'pranzo', componente: 'secondo', opzioni: soli(SECONDI) }, contorno('pranzo'), olio('pranzo', ml), ...(livello ? [{ pasto: 'pranzo', componente: 'pane', opzioni: soli([pane]) }] : []),
      { pasto: 'merenda', opzioni: [o('Yogurt', yogurt), o('Yogurt e noci', yogurt, noci), o('Yogurt e mandorle', yogurt, mandorle)] },
      { pasto: 'cena', componente: 'primo', opzioni: soli([pane, a('patate', 'patate')]) },
      { pasto: 'cena', componente: 'secondo', opzioni: soli(SECONDI) }, contorno('cena'), olio('cena', ml), { pasto: 'cena', componente: 'frutta', opzioni: soli([frutta]) },
    ],
    // Volte a settimana: dal valore piu' basso al piu' alto delle tre colonne (1500, 2000 e 2500 kcal). Il testo ammette i legumi anche piu' spesso.
    frequenze: [
      { gruppo: 'legumi', min: 3 }, { gruppo: 'pesce', min: 2, max: 4 }, { gruppo: 'pesce conservato', max: 1 }, { gruppo: 'carne bianca', min: 1, max: 3 }, { gruppo: 'carne rossa', max: 1 },
      { gruppo: 'uova', min: 1, max: 2 }, { gruppo: 'formaggi', max: 3 }, { gruppo: 'patate', min: 1, max: 2 }, { gruppo: 'frutta secca', min: 1, max: 2 }, { gruppo: 'cereali da colazione', max: 3 }, { gruppo: 'sostituti del pane', max: 1 },
    ],
    note: [
      'Indicazioni generali per adulti sani, non una dieta: non tengono conto di malattie, terapie, gravidanza o allattamento. In questi casi, e per dimagrire o aumentare di peso, serve un professionista.',
      `Porzioni e frequenze: ${FONTE_BASE}. Gli alimenti e gli abbinamenti li ha scelti l'app.`,
      'Affettati, dolci, snack e bevande zuccherate non sono previsti: le linee guida li considerano occasionali. Acqua: almeno 6-10 bicchieri da 200 ml al giorno.',
    ],
  };
}
