// Dizionari di riserva. L'importazione dichiara gia' allergeni, gruppi e freschezza:
// questi elenchi servono da secondo controllo e, nel dubbio, escludono.
import { chiave, contiene, togli } from './testo.js';

const l = s => s.split(',').map(x => x.trim()).filter(Boolean);

export const ALLERGENI = {
  glutine: { nome: 'Glutine', sinonimi: l('glutine,celiachia,celiaco'),
    frasi: l('glutine,frumento,grano,pasta,pane,farro,orzo,segale,kamut,avena,cous cous,couscous,cuscus,bulgur,seitan,farina,cracker,crackers,fette biscottate,biscotti,grissini,pizza,focaccia,piadina,brioche,cornetto,croissant,muesli,granola,cereali,semola,semolino,gnocchi,lasagne,tortellini,ravioli,spaghetti,penne,fusilli,rigatoni,maccheroni,tagliatelle,linguine,orecchiette,farfalle,panino,toast,pancarre,pangrattato,crostini,taralli,freselle,friselle,birra,besciamella,torta,crostata,impanato,impanata,cotoletta,salsa soia,crusca,wrap,tortilla,pancake,plumcake,bruschetta,savoiardi,porridge'),
    esente: l('senza glutine,gluten free'),
    salvo: l('grano saraceno,pasta riso,pasta mais,pasta legumi,pasta lenticchie,pasta ceci,pasta piselli,pasta acciughe,farina riso,farina mais,farina ceci,farina mandorle,farina cocco,farina castagne') },
  latte: { nome: 'Latte (allergia)', sinonimi: l('latte,latticini,latte e derivati'), anche: ['lattosio'],
    frasi: l('latte,latticini,lattosio,formaggio,yogurt,yoghurt,burro,panna,ricotta,mozzarella,parmigiano,grana,pecorino,stracchino,gorgonzola,feta,mascarpone,scamorza,provola,provolone,asiago,fontina,crescenza,robiola,philadelphia,kefir,skyr,caciotta,taleggio,emmental,emmenthal,edamer,brie,burrata,quark,besciamella,gelato,budino,pesto,parmigiana,caprino,squacquerone,stracciatella,tiramisu,lasagne,whey,sieroproteine,cappuccino,caffelatte,primo sale,certosa,halloumi,casatella,montasio,caciocavallo,cheesecake,tzatziki'),
    salvo: l('latte soia,latte mandorla,latte riso,latte avena,latte cocco,yogurt soia,yogurt cocco,burro arachidi,burro mandorle,burro cacao,burro nocciole') },
  uova: { nome: 'Uova', sinonimi: l('uova'),
    frasi: l('uova,albume,tuorlo,frittata,maionese,omelette,carbonara,tiramisu,meringa,tagliatelle,lasagne,tortellini,ravioli,crespelle,pancake,torta,biscotti,savoiardi,pan spagna,cotoletta,plumcake,brioche,gnocchi,polpette,crostata'), salvo: [] },
  pesce: { nome: 'Pesce', sinonimi: l('pesce'),
    frasi: l('pesce,salmone,tonno,merluzzo,nasello,platessa,sogliola,orata,branzino,spigola,trota,sgombro,sarde,sardine,acciughe,alici,cernia,halibut,baccala,stoccafisso,persico,palombo,surimi,bottarga,rombo,triglia,anguilla,colatura,scorfano,pangasio,dentice'), salvo: [] },
  crostacei: { nome: 'Crostacei', sinonimi: l('crostacei'),
    frasi: l('crostacei,gamberi,gamberetti,gamberoni,scampi,aragosta,astice,granchio,mazzancolle,canocchie,frutti mare,surimi,paella,scoglio'), salvo: [] },
  molluschi: { nome: 'Molluschi', sinonimi: l('molluschi'),
    frasi: l('molluschi,polpo,polipo,calamari,calamaretti,seppia,totano,moscardini,cozze,vongole,ostriche,capesante,lumache,frutti mare,insalata mare,paella,scoglio'), salvo: [] },
  arachidi: { nome: 'Arachidi', sinonimi: l('arachidi'), frasi: l('arachidi,noccioline,frutta secca,mix semi'), salvo: [] },
  guscio: { nome: 'Frutta a guscio', sinonimi: l('frutta a guscio,frutta secca'),
    frasi: l('frutta guscio,frutta secca,noci,nocciole,mandorle,mandorla,pistacchi,anacardi,pecan,macadamia,pesto,nutella,gianduia,marzapane,muesli,granola,amaretti,torrone'),
    salvo: l('noce moscata,noce cocco,noce vitello,noce burro') },
  soia: { nome: 'Soia', sinonimi: l('soia'), frasi: l('soia,tofu,tempeh,edamame,miso,lecitina'), salvo: [] },
  sedano: { nome: 'Sedano', sinonimi: l('sedano'), frasi: l('sedano,soffritto,dado,minestrone,brodo'), salvo: [] },
  senape: { nome: 'Senape', sinonimi: l('senape'), frasi: l('senape,mostarda'), salvo: [] },
  sesamo: { nome: 'Sesamo', sinonimi: l('sesamo'), frasi: l('sesamo,tahina,tahin,hummus,gomasio,mix semi'), salvo: [] },
  solfiti: { nome: 'Solfiti', sinonimi: l('solfiti,anidride solforosa'), frasi: l('solfiti,vino,aceto,uvetta,frutta disidratata,albicocche secche'), salvo: [] },
  lupini: { nome: 'Lupini', sinonimi: l('lupini'), frasi: l('lupini'), salvo: [] },
};

ALLERGENI.lattosio = { nome: 'Lattosio (intolleranza)', sinonimi: l('lattosio,intolleranza lattosio'), anche: ['latte'],
  frasi: ALLERGENI.latte.frasi, salvo: ALLERGENI.latte.salvo, esente: l('senza lattosio,delattosato,parmigiano,grana') };

/** Riporta un nome libero ("celiachia", "lattosio") al codice dell'allergene, se corrisponde. */
export function codiceAllergene(testo) {
  const k = chiave(testo);
  for (const [cod, a] of Object.entries(ALLERGENI)) {
    if (cod === testo || chiave(a.nome) === k || a.sinonimi.some(s => chiave(s) === k)) return cod;
  }
  return null;
}

/** Elenco dei divieti di una persona: allergeni noti e parole libere. */
export function divieti(persona) {
  const codici = new Set(persona.allergeni || []);
  const libere = [];
  for (const a of persona.altreAllergie || []) {
    const c = codiceAllergene(a);
    if (c) codici.add(c); else if (chiave(a)) libere.push(a);
  }
  return [
    ...[...codici].filter(c => Object.hasOwn(ALLERGENI, c)).map(cod => ({ cod, nome: ALLERGENI[cod].nome, frasi: ALLERGENI[cod].frasi, salvo: ALLERGENI[cod].salvo, esente: ALLERGENI[cod].esente, anche: ALLERGENI[cod].anche || [] })),
    ...libere.map(f => ({ cod: null, nome: f, frasi: [f], salvo: [] })),
  ];
}

const frasiTrovate = (testo, d) => {
  if (d.esente?.some(f => contiene(testo, f))) return [];
  const t = togli(testo, d.salvo);
  return d.frasi.filter(f => t.includes(` ${chiave(f)} `));
};

/** Nome del divieto violato dall'ingrediente, oppure null. */
export function ingredienteVietato(ing, elenco) {
  for (const d of elenco) {
    const dichiarati = d.cod ? (ing.allergeni || []).map(codiceAllergene) : [];
    if (dichiarati.includes(d.cod) && d.cod) return d.nome;
    if (dichiarati.some(c => d.anche.includes(c)) && !d.esente?.some(f => contiene(ing.alimento, f))) return d.nome;
    if (frasiTrovate(ing.alimento, d).length) return d.nome;
    if (!d.cod && [...(ing.gruppi || []), ...(ing.allergeni || [])].some(g => contiene(g, d.frasi[0]))) return d.nome;
  }
  return null;
}

/** Il nome del piatto puo' nascondere un allergene non elencato fra gli ingredienti (es. "pasta al pesto"). */
export function nomeVietato(opzione, elenco) {
  for (const d of elenco) {
    const trovate = frasiTrovate(opzione.nome, d);
    if (!trovate.length) continue;
    if (opzione.ingredienti.some(i => ingredienteVietato(i, [d]))) continue; // gestito sull'ingrediente
    if (trovate.some(f => !opzione.ingredienti.some(i => contiene(i.alimento, f)))) return d.nome;
  }
  return null;
}

const GRUPPI = {
  pesce: ALLERGENI.pesce.frasi,
  legumi: l('legumi,ceci,lenticchie,fagioli,piselli,fave,cannellini,borlotti,lupini,edamame,cicerchie'),
  uova: l('uova,albume,frittata,omelette'),
  'carne bianca': l('carne bianca,pollo,tacchino,coniglio'),
  'carne rossa': l('carne rossa,manzo,vitello,vitellone,maiale,agnello,bovino,cavallo,bresaola,hamburger,bistecca,lonza'),
  salumi: l('salumi,affettati,prosciutto,bresaola,salame,mortadella,speck,pancetta,wurstel'),
  formaggi: ALLERGENI.latte.frasi.filter(f => !/latte|latticini|lattosio|yog|burro|panna|besciamella|gelato|budino|pesto|parmigiana|tiramisu|lasagne|whey|siero|cappuccino|cheesecake|tzatziki|kefir|skyr/.test(f)),
};
const memoGruppi = new Map();
export function gruppiDi(ing) {
  const id = ing.alimento + '|' + (ing.gruppi || []).join('|');
  if (!memoGruppi.has(id)) {
    const g = new Set((ing.gruppi || []).map(chiave));
    for (const [nome, frasi] of Object.entries(GRUPPI)) if (frasi.some(f => contiene(ing.alimento, f))) g.add(chiave(nome));
    if (g.has(chiave('carne bianca')) || g.has(chiave('carne rossa'))) g.add(chiave('carne'));
    memoGruppi.set(id, g);
  }
  return memoGruppi.get(id);
}
export const appartiene = (ing, gruppo) => gruppiDi(ing).has(chiave(gruppo)) || contiene(ing.alimento, gruppo);

export const REPARTI = ['Frutta e verdura', 'Carne', 'Pesce', 'Latte, uova e formaggi', 'Pane e forno', 'Dispensa', 'Surgelati', 'Bevande', 'Altro'];
const PER_REPARTO = [
  ['Surgelati', l('surgelato,surgelata,surgelati,surgelate')],
  ['Dispensa', l('in scatola,scatola,sott olio,secchi,secche,olio,aceto,sale,pepe,spezie,passata,pelati,pasta,riso,farro,orzo,quinoa,cous cous,couscous,bulgur,avena,farina,cracker,crackers,gallette,fette biscottate,biscotti,cereali,muesli,miele,marmellata,confettura,zucchero,cioccolato,caffe,lenticchie,ceci,fagioli,cannellini,borlotti,noci,mandorle,nocciole,arachidi,semi,tonno,polenta,origano,curcuma,cannella,paprika,curry,peperoncino,noce moscata,capperi,olive,lievito,cacao,fiocchi,granola,burro arachidi,dado,pangrattato,semola,senape,ketchup,maionese,salsa soia,dolcificante,proteine,pistacchi,anacardi,pinoli,uvetta,pesto')],
  ['Pesce', [...ALLERGENI.pesce.frasi, ...ALLERGENI.crostacei.frasi, ...ALLERGENI.molluschi.frasi]],
  ['Carne', [...GRUPPI['carne bianca'], ...GRUPPI['carne rossa'], ...GRUPPI.salumi, 'carne']],
  ['Latte, uova e formaggi', [...ALLERGENI.latte.frasi, 'uova', 'albume']],
  ['Pane e forno', l('pane,panino,focaccia,pizza,piadina')],
  ['Frutta e verdura', l('verdura,verdure,frutta,frutto,ortaggi,insalata,lattuga,rucola,spinaci,bietole,zucchine,melanzane,peperoni,pomodori,pomodorini,carote,finocchi,cavolfiore,broccoli,cavolo,verza,zucca,asparagi,carciofi,fagiolini,piselli,cetrioli,radicchio,cicoria,funghi,patate,cipolla,aglio,porri,sedano,basilico,prezzemolo,mela,pera,banana,arancia,mandarini,kiwi,fragole,pesca,albicocche,uva,melone,anguria,ananas,limone,frutti bosco,mirtilli,avocado,prugne,ciliegie')],
  ['Bevande', l('acqua,the,te,tisana,succo,vino,birra,bevanda')],
];
/** Nomi non in elenco: decide il gruppo scritto nel piano. */
const PER_GRUPPO = [[/secc|cereal|legum|semi|condiment|oli/, 'Dispensa'], [/verdur|ortagg|frutta/, 'Frutta e verdura'], [/pesc|crostac|mollusc/, 'Pesce'], [/carn|salum|affettat/, 'Carne'], [/latt|yogurt|formagg|uov/, 'Latte, uova e formaggi'], [/pane/, 'Pane e forno'], [/bevand/, 'Bevande']];
export function repartoDi(ing) {
  if (REPARTI.includes(ing.reparto)) return ing.reparto;
  return PER_REPARTO.find(([, frasi]) => frasi.some(f => contiene(ing.alimento, f)))?.[0]
    || (ing.gruppi || []).map(g => PER_GRUPPO.find(([r]) => r.test(g.toLowerCase()))?.[1]).find(Boolean) || 'Altro';
}
const DUREVOLI = l('parmigiano,grana,pecorino,uova,burro,patate,cipolla,aglio,uht,lunga conservazione,yogurt');
function frescoDi(ing) {
  if (typeof ing.fresco === 'boolean') return ing.fresco;
  if (DUREVOLI.some(f => contiene(ing.alimento, f))) return false;
  return ['Frutta e verdura', 'Carne', 'Pesce', 'Latte, uova e formaggi', 'Pane e forno'].includes(repartoDi(ing));
}

export const POSTI = { freschi: 'Freschi', settimana: 'Spesa della settimana', scorta: 'Scorte del mese' };
/** In quale spesa finisce un alimento. La scelta fatta a mano ha la precedenza. */
export function postoDi(ing, scelte = {}) {
  const k = chiave(ing.alimento);
  if (Object.hasOwn(scelte, k) && Object.hasOwn(POSTI, scelte[k])) return scelte[k];
  if (frescoDi(ing)) return 'freschi';
  return repartoDi(ing) === 'Dispensa' ? 'scorta' : 'settimana';
}

const CUCINABILI = l('riso,farro,orzo,quinoa,cous cous,couscous,bulgur,ceci,lenticchie,fagioli,cannellini,borlotti,pollo,tacchino,patate,zucca,cavolfiore,broccoli,spinaci,bietole,fagiolini');
export const cucinabile = nome => !contiene(nome, 'gallette') && !contiene(nome, 'latte') && CUCINABILI.some(f => contiene(nome, f));
