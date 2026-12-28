// Due persone e due piani inventati, per provare l'app e per i test. Non sono indicazioni alimentari.
const a = (alimento, qta, unita, gruppi, allergeni = [], fresco = false) => ({ alimento, qta, unita, gruppi: gruppi ? [gruppi] : [], allergeni, fresco });
const o = (nome, ...ingredienti) => ({ nome, ingredienti });
const pasta = q => a('pasta', q, 'g', 'cereali', ['glutine']), riso = q => a('riso', q, 'g', 'cereali'), pane = q => a('pane', q, 'g', 'cereali', ['glutine'], true);
const pollo = q => a('petto di pollo', q, 'g', 'carne bianca', [], true), merluzzo = q => a('merluzzo', q, 'g', 'pesce', ['pesce'], true), salmone = q => a('salmone', q, 'g', 'pesce', ['pesce'], true);
const manzo = q => a('manzo', q, 'g', 'carne rossa', [], true), ceci = q => a('ceci in scatola', q, 'g', 'legumi'), lenticchie = q => a('lenticchie secche', q, 'g', 'legumi'), uova = q => a('uovo', q, 'pz', 'uova', ['uova']);
const mozzarella = q => a('mozzarella', q, 'g', 'formaggi', ['latte'], true), olio = q => a('olio extravergine', q, 'g'), zucchine = q => a('zucchina', q, 'g', 'verdura', [], true), insalata = q => a('insalata', q, 'g', 'verdura', [], true), passata = q => a('passata di pomodoro', q, 'g', 'verdura');
const G = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'];

const pranzi = [o('Pasta al pomodoro', pasta(80), passata(100), olio(10)), o('Riso e zucchine', riso(80), zucchine(200), olio(10)), o('Pasta e ceci', pasta(60), ceci(120), olio(10)), o('Riso e pollo', riso(70), pollo(100), olio(10)), o('Pasta e lenticchie', pasta(60), lenticchie(50), olio(10)), o('Pasta e zucchine', pasta(80), zucchine(200), olio(10)), o('Riso al pomodoro', riso(80), passata(100), olio(10))];
const cene = [o('Merluzzo con insalata', merluzzo(200), insalata(100), pane(50), olio(10)), o('Frittata', uova(2), zucchine(200), pane(50), olio(10)), o('Pollo con insalata', pollo(150), insalata(100), pane(50), olio(10)), o('Salmone con zucchine', salmone(150), zucchine(200), pane(50), olio(10)), o('Mozzarella con insalata', mozzarella(125), insalata(100), pane(50), olio(10)), o('Merluzzo con zucchine', merluzzo(200), zucchine(200), pane(50), olio(10)), o('Manzo con insalata', manzo(130), insalata(100), pane(50), olio(10))];

export const PIANO_GIORNI = {
  nome: 'Piano a giorni (esempio)',
  menu: [
    { giorno: null, pasto: 'colazione', opzioni: [o('Yogurt e avena', a('yogurt', 150, 'g', 'latticini', ['latte']), a("fiocchi d'avena", 40, 'g', 'cereali', ['glutine'])), o('Pane e marmellata', pane(60), a('marmellata', 25, 'g'))] },
    { giorno: null, pasto: 'merenda', opzioni: [o('Mela', a('mela', 1, 'pz', 'frutta', [], true)), o('Banana', a('banana', 1, 'pz', 'frutta', [], true))] },
    ...G.flatMap((giorno, i) => [{ giorno, pasto: 'pranzo', opzioni: [pranzi[i]] }, { giorno, pasto: 'cena', opzioni: [cene[i]] }]),
  ],
  scambi: [{ nome: 'Cereali', alimenti: [pasta(80), riso(80), a('farro', 80, 'g', 'cereali', ['glutine']), a('patata', 300, 'g')] }, { nome: 'Pane', alimenti: [pane(50), a('gallette di riso', 35, 'g', 'cereali')] }],
  frequenze: [{ gruppo: 'pesce', min: 3 }, { gruppo: 'carne rossa', max: 1 }],
  note: ['Esempio inventato: non è un piano reale.'],
};
export const PIANO_OPZIONI = {
  nome: 'Piano a scelta (esempio)',
  menu: [
    { pasto: 'colazione', opzioni: [o('Yogurt e avena', a('yogurt', 200, 'g', 'latticini', ['latte']), a("fiocchi d'avena", 60, 'g', 'cereali', ['glutine'])), o('Pane e marmellata', pane(90), a('marmellata', 30, 'g'))] },
    { pasto: 'pranzo', componente: 'primo', opzioni: [o('Pasta al pomodoro', pasta(110), passata(120), olio(10)), o('Riso e zucchine', riso(110), zucchine(200), olio(10))] },
    { pasto: 'pranzo', componente: 'secondo', opzioni: [o('Petto di pollo', pollo(100)), o('Ceci', ceci(150)), o('Merluzzo', merluzzo(150))] },
    { pasto: 'merenda', opzioni: [o('Mela', a('mela', 1, 'pz', 'frutta', [], true)), o('Noci', a('noci', 30, 'g', '', ['guscio']))] },
    { pasto: 'cena', opzioni: [o('Merluzzo con insalata', merluzzo(250), insalata(100), pane(90), olio(10)), o('Pollo con insalata', pollo(200), insalata(100), pane(90), olio(10)), o('Frittata', uova(3), zucchine(200), pane(90), olio(10)), o('Manzo con insalata', manzo(180), insalata(100), pane(90), olio(10)), o('Lenticchie e riso', lenticchie(70), riso(60), olio(10))] },
  ],
  scambi: [{ nome: 'Pesce', alimenti: [merluzzo(200), salmone(130)] }],
  frequenze: [{ gruppo: 'pesce', min: 3, max: 4 }, { gruppo: 'legumi', min: 3 }, { gruppo: 'carne rossa', max: 1 }, { gruppo: 'uova', max: 2 }],
};
