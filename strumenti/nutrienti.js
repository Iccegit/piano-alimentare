// Genera js/nutrienti.js dai file originali USDA SR28 (ABBREV.txt e FOOD_DES.txt).
// Uso: node strumenti/nutrienti.js CARTELLA_DATI
// Fonte: US Department of Agriculture, Agricultural Research Service. USDA National Nutrient Database
// for Standard Reference, Release 28 (2015). Copia usata: pacchetto npm fda-nutrient-database 1.0.2.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Nomi italiani -> codice USDA. Valori riferiti al prodotto crudo o secco, salvo "in scatola".
const VOCI = `
15015 merluzzo;nasello
15236 salmone
15121 tonno;tonno al naturale;tonno in scatola
15119 tonno sott'olio;tonno all'olio
15127 tonno fresco
15240 trota
15046 sgombro
15001 acciughe;alici
15091 orata;branzino;spigola
15028 platessa;sogliola
15110 pesce spada
15175 calamari;totano
15166 polpo
15163 seppia
15164 cozze
15157 vongole
15149 gamberi;gamberetti
05062 pollo;petto di pollo
05096 coscia di pollo;sovracoscia di pollo
05219 tacchino;fesa di tacchino;petto di tacchino
17177 coniglio
23557 manzo;manzo magro;bovino magro;vitellone
23562 macinato di manzo;hamburger di manzo
17107 vitello
10024 maiale;lonza di maiale;lonza
10060 filetto di maiale
17170 cavallo
01123 uovo
01124 albume
01026 mozzarella
01036 ricotta
01033 parmigiano;grana
01019 feta
01035 provolone
01020 fontina
01038 pecorino
01077 latte;latte intero
01079 latte parzialmente scremato
01085 latte scremato
01116 yogurt;yogurt bianco;yogurt intero
01118 yogurt magro
01256 yogurt greco 0;yogurt greco magro
01293 yogurt greco
16120 bevanda di soia;latte di soia
14091 bevanda di mandorla;latte di mandorla
14639 bevanda di riso;latte di riso
16126 tofu
16114 tempeh
16056 ceci secchi
16358 ceci in scatola;ceci lessati
16069 lenticchie secche
16070 lenticchie in scatola;lenticchie lessate
16049 cannellini secchi;fagioli secchi
16146 fagioli in scatola;fagioli lessati;borlotti in scatola
11304 piselli;piselli freschi
11312 piselli surgelati
11052 fagiolini
20420 pasta;spaghetti;penne;fusilli;rigatoni
20124 pasta integrale
20091 pasta senza glutine;pasta di mais
20444 riso;riso bianco;riso basmati
20036 riso integrale
20140 farro
20005 orzo;orzo perlato
20035 quinoa
20028 cous cous;couscous
20012 bulgur
20008 grano saraceno
08120 fiocchi d'avena;avena
08020 fiocchi di mais;corn flakes
11352 patata
11507 patata dolce
18033 pane;pane bianco
18075 pane integrale
18060 pane di segale
28337 pane senza glutine
19052 gallette di riso
19419 gallette di mais
18228 cracker;crackers
18224 fette biscottate
18080 grissini
12061 mandorle
12155 noci
12120 nocciole
12151 pistacchi
12087 anacardi
16087 arachidi
16098 burro di arachidi
12014 semi di zucca
12036 semi di girasole
12023 semi di sesamo
12220 semi di lino
12006 semi di chia
04053 olio;olio extravergine;olio d'oliva
01145 burro
19297 marmellata;confettura
19296 miele
19335 zucchero
19904 cioccolato fondente
09003 mela
09252 pera
09040 banana
09202 arancia
09148 kiwi
09316 fragole
09236 pesca
09021 albicocche
09132 uva
09181 melone
09326 anguria
09266 ananas
09050 mirtilli
09279 prugne
09070 ciliegie
09218 mandarini;clementine
09037 avocado
11477 zucchina
11124 carota
11457 spinaci
11957 finocchio
11253 insalata;lattuga
11959 rucola
11529 pomodoro;pomodorini
11547 passata di pomodoro
11209 melanzana
11821 peperone
11090 broccoli
11135 cavolfiore
11109 cavolo
11114 verza
11011 asparagi
11007 carciofi
11205 cetriolo
11952 radicchio
11152 cicoria
11260 funghi
11282 cipolla
11246 porri
11143 sedano
11643 zucca
11147 bietole
`.trim().split('\n').map(r => [r.slice(0, 5), r.slice(6).split(';')]);

const cartella = process.argv[2], righe = f => readFileSync(join(cartella, f), 'latin1').split(/\r?\n/).filter(Boolean).map(r => r.split('^').map(x => x.replace(/^~|~$/g, '')));
const nomi = new Map(righe('FOOD_DES.txt').map(r => [r[0], r[2]])), valori = new Map(righe('ABBREV.txt').map(r => [r[0], [r[3], r[4], r[7], r[5]]]));
const out = VOCI.map(([id, alias]) => {
  const v = valori.get(id), n = nomi.get(id);
  if (!v || !n || v.some(x => x === '')) throw new Error('Dato mancante per ' + id);
  return `  [${JSON.stringify(alias)}, ${v.map(x => +(+x).toFixed(1)).join(', ')}], // ${id} ${n}`;
});
writeFileSync(new URL('../js/nutrienti.js', import.meta.url), `// GENERATO da strumenti/nutrienti.js: non modificare a mano.
// Fonte: USDA National Nutrient Database for Standard Reference, Release 28 (2015), di pubblico dominio.
// Per 100 g di parte edibile: kcal, proteine, carboidrati, grassi. Accanto: codice e nome USDA.
export const FONTE = 'USDA SR28 (2015)';
export const TABELLA = [
${out.join('\n')}
];
`);
console.log(out.length, 'alimenti');
