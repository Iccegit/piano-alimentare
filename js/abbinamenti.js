// Dagli alimenti sciolti al piatto. Molti piani elencano solo "un carboidrato, un secondo, una verdura a scelta":
// qui sta cosa sta bene insieme, quali alimenti concreti proporre per le voci generiche e come si chiama il piatto.
// Sono criteri di cucina, non nutrizionali: non cambiano quantita' ne' frequenze del piano.
import { chiave, contiene } from './testo.js';
import { appartiene, ingredienteVietato } from './alimenti.js';

const l = s => s.split(',').map(x => x.trim());
const uno = s => { const f = l(s); return i => f.some(x => contiene(i.alimento, x)); };

// ---------- che cos'e' un alimento nel piatto (conta l'ordine) ----------
const TIPI = [
  ['proteina', 'pastalegumi', uno('pasta di legumi,pasta di lenticchie,pasta di ceci,pasta di piselli')],
  ['carbo', 'gnocchi', uno('gnocchi')],
  ['carbo', 'ripiena', uno('tortellini,ravioli,cappelletti,agnolotti')],
  ['carbo', 'pasta', uno('pasta,spaghetti,penne,fusilli,rigatoni,linguine,tagliatelle')],
  ['carbo', 'riso', i => uno('riso')(i) && !uno('gallette,farina,bevanda,fiocchi,latte')(i)],
  ['carbo', 'chicco', uno('cous cous,couscous,cuscus,farro,orzo,bulgur,quinoa,miglio,amaranto,grano saraceno,kamut,sorgo')],
  ['carbo', 'mais', uno('mais,polenta')],
  ['carbo', 'piadina', uno('piadina')],
  ['carbo', 'secco', uno('wasa,cracker,crackers,gallette,fette biscottate,grissini,friselle')],
  ['carbo', 'pane', uno('pane,panino,focaccia')],
  ['carbo', 'patate', uno('patate')],
  ['proteina', 'tagliata', uno('tartare,roastbeef,carpaccio')],
  ['proteina', 'affettati', i => appartiene(i, 'affettati') || appartiene(i, 'salumi')],
  ['proteina', 'conserva', i => (appartiene(i, 'pesce') && uno('scatola,tonno,sgombro,acciughe,alici,sardine,sarde')(i))],
  ['proteina', 'mare', i => appartiene(i, 'crostacei') || appartiene(i, 'molluschi') || uno('gamberi,gamberetti,calamari,seppia,polpo,piovra,totano,cozze,vongole,molluschi')(i)],
  ['proteina', 'pesce', i => appartiene(i, 'pesce')],
  ['proteina', 'bianca', i => appartiene(i, 'carne bianca')],
  ['proteina', 'rossa', i => appartiene(i, 'carne')],
  ['proteina', 'legumi', i => appartiene(i, 'legumi') || uno('soia')(i)],
  ['proteina', 'uova', i => appartiene(i, 'uova')],
  ['proteina', 'stagionato', uno('grana,parmigiano,pecorino,provolone,taleggio,brie,asiago,fontina,formaggio stagionato')],
  ['proteina', 'fresco', i => appartiene(i, 'formaggi')],
  ['verdura', 'verdura', i => appartiene(i, 'verdura')],
];
const memoTipo = new Map();
export function tipoDi(ing) {
  const k = ing.alimento + '|' + (ing.gruppi || []).join('|');
  if (!memoTipo.has(k)) { const t = TIPI.find(([, , vale]) => vale(ing)); memoTipo.set(k, t ? { ruolo: t[0], tipo: t[1] } : null); }
  return memoTipo.get(k);
}

// ---------- cosa sta bene insieme ----------
// 2 = classico, 1 = va bene, 0 = indifferente, -1 = insolito, -2 = stona.
const CARBO = ['pasta', 'gnocchi', 'ripiena', 'riso', 'chicco', 'mais', 'piadina', 'secco', 'pane', 'patate'];
const COPPIE = {
  legumi:      [2, -2, -2, 2, 2, -1, -2, -2, 1, -1],
  pastalegumi: [-2, -2, -2, -2, -2, -2, -2, -1, 2, -2],
  bianca:      [0, -1, -2, 2, 1, 1, 1, -2, 1, 2],
  rossa:       [2, 2, -2, 0, 0, 2, -1, -2, 1, 2],
  pesce:       [0, -2, -2, 1, 0, -1, -2, -2, 1, 2],
  conserva:    [2, -2, -2, 2, 1, -2, -1, 1, 2, 1],
  mare:        [2, -1, -2, 2, 1, -1, -2, -2, 0, 2],
  uova:        [0, -2, -2, 0, 1, -1, -1, 0, 2, 1],
  tagliata:    [-2, -2, -2, -1, -1, -1, 0, 1, 2, 2],
  affettati:   [-1, -2, 0, -2, -2, -1, 2, 2, 2, 0],
  fresco:      [2, 2, 0, -1, 1, 1, 2, 2, 2, 0],
  stagionato:  [1, 2, 1, 0, -1, 2, -1, 1, 2, 0],
};
// Verdure di stagione in Italia: mesi, se si mangia cruda, se fa da condimento a pasta e cereali.
const tutto = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const VERDURE = [
  ['spinaci', [1, 2, 3, 4, 5, 10, 11, 12], 0, 1], ['broccoli', [1, 2, 3, 10, 11, 12], 0, 1], ['cavolfiore', [1, 2, 3, 10, 11, 12], 0, 0], ['finocchi', [1, 2, 3, 4, 10, 11, 12], 1, 0],
  ['carote', tutto, 1, 0], ['zucca', [1, 2, 9, 10, 11, 12], 0, 1], ['radicchio', [1, 2, 3, 10, 11, 12], 1, 1], ['carciofi', [1, 2, 3, 4, 11, 12], 0, 1], ['cime di rapa', [1, 2, 3, 11, 12], 0, 1],
  ['funghi', [9, 10, 11, 12], 0, 1], ['bietole', [3, 4, 5, 6, 9, 10, 11], 0, 0], ['asparagi', [4, 5, 6], 0, 1], ['zucchine', [5, 6, 7, 8, 9], 0, 1], ['melanzane', [6, 7, 8, 9], 0, 1],
  ['peperoni', [6, 7, 8, 9], 0, 1], ['pomodori', [6, 7, 8, 9], 1, 1], ['fagiolini', [6, 7, 8, 9], 0, 0], ['cetrioli', [6, 7, 8], 1, 0], ['insalata', tutto, 1, 0],
];
const CRUDE = VERDURE.filter(v => v[2]).map(v => v[0]).concat('rucola', 'lattuga'), CONDIMENTO = VERDURE.filter(v => v[3]).map(v => v[0]), FOGLIA = ['insalata', 'rucola', 'lattuga'];
const e = (ing, nomi) => nomi.some(n => contiene(ing.alimento, n));
const PRIMI = new Set(['pasta', 'gnocchi', 'ripiena', 'riso', 'chicco']);

/** Quanto stanno bene due alimenti dello stesso pasto. */
export function accordo(a, b) {
  const x = tipoDi(a), y = tipoDi(b);
  if (!x || !y || x.ruolo === y.ruolo) return 0;
  if (y.ruolo === 'carbo' || (x.ruolo === 'verdura' && y.ruolo === 'proteina')) return accordo(b, a);
  if (y.ruolo === 'proteina') return COPPIE[y.tipo][CARBO.indexOf(x.tipo)];
  // Da qui b e' una verdura.
  if (x.ruolo === 'carbo') return PRIMI.has(x.tipo) ? (e(b, CONDIMENTO) ? 1 : e(b, FOGLIA) ? -1 : 0) : x.tipo === 'piadina' || x.tipo === 'secco' ? (e(b, CRUDE) ? 1 : -1) : 0;
  if (x.tipo === 'affettati') return e(b, CRUDE) ? 1 : -1;
  return x.tipo === 'pastalegumi' ? (e(b, CONDIMENTO) ? 1 : -1) : 0;
}
/** Accordo fra due voci del menu: la somma, ma basta una coppia stonata a rovinarlo. */
export function accordoVoci(a, b) {
  const v = a.ingredienti.flatMap(i => b.ingredienti.map(j => accordo(i, j)));
  const giu = Math.min(0, ...v);
  return giu < 0 ? giu : Math.max(0, ...v);
}
/** Giudizio di una scelta rispetto al resto del pasto: 1 sta bene, -1 insolita, 0 niente da dire. */
export function conIlResto(voce, altre) {
  const v = altre.filter(x => !x.scoperto).map(x => accordoVoci(voce, x));
  return v.some(n => n < 0) ? -1 : v.some(n => n > 0) ? 1 : 0;
}
/** Alimenti che i piani elencano ma che si trovano o si cucinano di rado: ammessi, solo proposti meno spesso. */
export const raro = uno('cavallo,lupini,piovra,pesce lama,aringa,soia,amaranto,kamut,ricciola,dentice,triglia,agnello,taleggio');
export const menoUsato = uno('miglio,grano saraceno,bulgur,orzo,quinoa,wasa,patata dolce,coniglio');

// ---------- voci generiche del piano ("verdura", "pesce", "carne magra") ----------
const FRUTTA = [['mela', tutto, 1], ['pera', [1, 2, 3, 8, 9, 10, 11, 12], 1], ['arancia', [1, 2, 3, 4, 11, 12], 1], ['kiwi', [1, 2, 3, 4, 11, 12], 0], ['mandarino', [1, 2, 11, 12], 0], ['fragole', [4, 5, 6], 0], ['albicocca', [6, 7], 0], ['pesca', [6, 7, 8, 9], 1], ['prugna', [7, 8, 9], 0], ['melone', [6, 7, 8], 0]];
const BIANCA = l('petto di pollo,tacchino,coniglio'), ROSSA = l('vitello,manzo,lonza di maiale');
const voce = (nomi, f) => [new Set(l(nomi).map(chiave)), f];
const GENERICI = [
  voce('verdura,verdure,verdura fresca,verdura di stagione,verdura a piacere,verdure miste,verdura mista,ortaggi,contorno di verdure', (i, m, altri) => VERDURE.filter(v => v[1].includes(m) && (!altri || v[2]) && (i.qta == null || !FOGLIA.includes(v[0]))).map(v => v[0])),
  voce('verdura cotta,verdure cotte', (i, m) => VERDURE.filter(v => v[1].includes(m) && !FOGLIA.includes(v[0]) && v[0] !== 'cetrioli').map(v => v[0])),
  voce('verdura cruda,verdure crude', (i, m) => VERDURE.filter(v => v[1].includes(m) && v[2]).map(v => v[0])),
  // "1 frutto": solo frutti di taglia media, perche' i piani contano due frutti piccoli per uno.
  voce('frutta,frutta fresca,frutta di stagione,frutto a piacere,frutta a piacere,frutto medio', (i, m) => FRUTTA.filter(f => f[1].includes(m) && (i.unita !== 'pz' || f[2])).map(f => f[0])),
  voce('carne magra,carne bianca,carne rossa,carne rossa magra,carne', i => { const t = [i.alimento, ...(i.gruppi || [])], b = t.some(x => contiene(x, 'bianca')), r = t.some(x => contiene(x, 'rossa')); return b && !r ? BIANCA : r && !b ? ROSSA : [...BIANCA, ...ROSSA]; }),
  voce('pesce,pesce fresco,pesce magro,pesce azzurro', i => (contiene(i.alimento, 'azzurro') ? l('sgombro,sardine,alici') : l('merluzzo,orata,branzino,sogliola,trota'))),
  voce('pesce in scatola', () => l('tonno in scatola al naturale,sgombro in scatola al naturale')),
  voce('legumi', () => l('lenticchie,ceci,fagioli,piselli')), voce('legumi secchi', () => l('lenticchie secche,ceci secchi,fagioli secchi')), voce('legumi freschi', () => l('piselli,fagioli freschi')),
  voce('affettato,affettati,affettato magro,affettati magri,salumi magri', () => l('bresaola,prosciutto crudo,prosciutto cotto')),
  voce('formaggio fresco,formaggi freschi', () => l('mozzarella,ricotta,primosale,feta')), voce('formaggio stagionato,formaggi stagionati', () => l('grana,parmigiano,provolone,pecorino')),
];
const ALLERGIE = { 'prosciutto cotto': ['latte'], soia: ['soia'] }; // spesso presente nell'impasto: nel dubbio si esclude
/** Alimenti concreti per una voce generica, gia' senza quelli vietati. null = la voce non e' generica. */
export function concreti(ing, mese, vietati, altri) {
  const k = chiave(ing.alimento), uguali = /^[a-zà-ù]+(\/[a-zà-ù]+)+$/i.test(ing.alimento) ? ing.alimento.split('/') : null;
  const nomi = uguali || GENERICI.find(([s]) => s.has(k))?.[1](ing, mese, altri);
  if (!nomi) return null;
  const out = nomi.map(alimento => {
    const mio = { ...ing, alimento, gruppi: [...new Set([...(ing.gruppi || []), ing.alimento])], allergeni: [...new Set([...(ing.allergeni || []), ...(ALLERGIE[alimento] || [])])] };
    if (BIANCA.includes(alimento)) mio.gruppi = ['carne bianca', ...mio.gruppi.filter(g => !contiene(g, 'rossa') && !contiene(g, 'bianca'))];
    if (ROSSA.includes(alimento)) mio.gruppi = ['carne rossa', ...mio.gruppi.filter(g => !contiene(g, 'rossa') && !contiene(g, 'bianca'))];
    if (contiene(alimento, 'scatola')) mio.gruppi.push('alimenti in scatola');
    return mio;
  }).filter(i => !ingredienteVietato(i, vietati));
  return out.length ? out : null;
}
/** Nome senza conservazione e taglio: "ceci secchi" e "ceci", "petto di pollo" e "pollo" si cucinano insieme. */
const DETTAGLI = new Set(l('secchi,scatola,barattolo,naturale,freschi,petto,fesa,filetto,magro,sgrassato,tostato').map(chiave));
export const base = nome => chiave(nome).split(' ').filter(p => !DETTAGLI.has(p)).join(' ') || chiave(nome);

// ---------- nome del piatto ----------
const PLURALE = Object.fromEntries(l('cece ceci,lenticchia lenticchie,pisello piselli,fava fave,fagiolo fagioli,lupino lupini,uovo uova,gambero gamberi,calamaro calamari,sardina sardine,sarda sarde,acciuga acciughe,seppia seppie,zucchina zucchine,carota carote,finocchio finocchi,broccolo broccoli,spinacio spinaci,carciofo carciofi,pomodoro pomodori,peperone peperoni,melanzana melanzane,fungo funghi').map(x => x.split(' ')));
/** Come `PLURALE`, ma solo per la prima parola: "pomodori" si', "passata di pomodoro" resta. */
const COMUNE = { ...PLURALE, ...Object.fromEntries(l('noce noci,mandorla mandorle,nocciola nocciole,pistacchio pistacchi,anacardo anacardi,arachide arachidi,oliva olive,patata patate,cipolla cipolle,cozza cozze,vongola vongole,scampo scampi,mollusco molluschi,galletta gallette,cavolino cavolini,asparago asparagi,fagiolino fagiolini,cetriolo cetrioli,ravanello ravanelli,fragola fragole,mirtillo mirtilli,lampone lamponi').map(x => x.split(' '))) };
const AGGETTIVI = Object.fromEntries(l('secco secchi,secca secche,fresco freschi,fresca fresche,dolce dolci,verde verdi,bianco bianchi,bianca bianche,rosso rossi,rossa rosse,nero neri,nera nere,surgelato surgelati,surgelata surgelate').map(x => x.split(' ')));
/** Nome da mostrare: molti piani arrivano al singolare ("pisello", "cece"). Con `uno` (un solo pezzo) resta com'e'. I dati non cambiano. */
export function comune(alimento, uno = false) {
  const p = alimento.split(' '), primo = p[0].toLowerCase();
  if (uno || !Object.hasOwn(COMUNE, primo) || /^noce (moscata|di )/i.test(alimento)) return alimento;
  const giusto = (x, y) => (/^[A-Z]/.test(x) ? y[0].toUpperCase() + y.slice(1) : y);
  return [giusto(p[0], COMUNE[primo]), ...p.slice(1).map((x, i, t) => (t.slice(0, i + 1).every(y => Object.hasOwn(AGGETTIVI, y.toLowerCase())) ? AGGETTIVI[x.toLowerCase()] : x))].join(' ');
}
const nome = i => i.alimento.toLowerCase().replace(/\s*(secch[ie]|al naturale|in scatola|in barattolo|fresch[ie]|sgrassato|senza pelle)\b/g, '').replace(/^patat[ae] (dolc[ei]|bianc\S+)/, (_, x) => (x[0] === 'd' ? 'patate dolci' : 'patate')).replace(/^patata$/, 'patate').split(' ').map(p => (Object.hasOwn(PLURALE, p) ? PLURALE[p] : p)).join(' ').trim();
/** "Quinoa con ceci e zucca", "Orata con patate e finocchi". null se il pasto non e' fatto di alimenti sciolti. */
export function componi(voci) {
  const parti = { carbo: [], proteina: [], verdura: [] };
  for (const v of voci) {
    if (v.scoperto) return null;
    const t = v.ingredienti.map(tipoDi), r = t[0]?.ruolo;
    if (!r) { if (v.ingredienti.length > 1) return null; continue; } // condimenti e simili
    if (t.some(x => x?.ruolo !== r)) return null; // e' gia' un piatto con un suo nome
    parti[r].push(...v.ingredienti.map((i, n) => ({ n: nome(i), tipo: t[n].tipo })));
  }
  const { proteina, verdura } = parti, primi = parti.carbo.filter(x => PRIMI.has(x.tipo)), carbo = primi.length ? primi : parti.carbo; // il pane accanto a un primo non da' il nome al piatto
  if (!carbo.length || !proteina.length) return null;
  const c = carbo.map(x => x.n).join(' e '), p = proteina.map(x => x.n), v = verdura.map(x => x.n);
  const [primo, ...resto] = PRIMI.has(carbo[0].tipo) || ['piadina', 'mais'].includes(carbo[0].tipo) ? [c, ...p, ...v] : carbo[0].tipo === 'patate' ? [p[0], ...p.slice(1), c, ...v] : [p[0], ...p.slice(1), ...v, c];
  const t = primo + (resto.length ? ' con ' + (resto.length > 1 ? resto.slice(0, -1).join(', ') + ' e ' : '') + resto.at(-1) : '');
  return t[0].toUpperCase() + t.slice(1);
}
