// Alimenti scritti a mano (allergie, preferiti, non graditi): separati anche se mancano le virgole, e controllati.
import { chiave, contiene } from './testo.js';
import { ALLERGENI, codiceAllergene } from './alimenti.js';
import { TABELLA } from './nutrienti.js';

const l = s => s.split(',');
/** Nomi di alimento conosciuti: tabelle dell'app piu' quelli comuni che non hanno valori nutrizionali. */
const NOTI = new Set([...TABELLA.flatMap(([nomi]) => nomi), ...Object.values(ALLERGENI).flatMap(a => [...a.frasi, ...a.salvo, ...(a.esente || []), ...a.sinonimi]),
  ...l('verdura,verdure,frutta,carne,carne bianca,carne rossa,legumi,salumi,affettati,formaggi,insalata,riso,pasta,patate,patate dolci,aglio,cipolla,cipolle,cipollotto,porro,scalogno,peperoni,peperoncino,melanzane,zucchine,zucca,pomodori,pomodorini,carciofi,asparagi,spinaci,bietole,broccoli,cavolfiore,cavolo,cavolini,verza,finocchi,carote,cetrioli,ravanelli,barbabietola,radicchio,rucola,lattuga,cicoria,indivia,funghi,tartufo,olive,capperi,prezzemolo,basilico,menta,rosmarino,salvia,origano,curry,curcuma,zenzero,cannella,pepe,zafferano,mela,pera,arancia,mandarino,limone,lime,pompelmo,kiwi,fragole,lamponi,mirtilli,more,ribes,ciliegie,albicocche,pesche,prugne,susine,fichi,uva,melone,anguria,ananas,mango,papaya,avocado,melograno,cachi,cocco,datteri,castagne,banana,pollo,tacchino,coniglio,manzo,vitello,maiale,agnello,cavallo,fegato,trippa,prosciutto,salame,speck,pancetta,wurstel,ceci,lenticchie,fagioli,fagiolini,piselli,fave,cioccolato,cacao,miele,marmellata,caffe,te,polenta,quinoa,miglio,semi lino,semi chia,semi zucca')].map(chiave).filter(Boolean));
/** Piatti in cui la "e" unisce: "pasta e fagioli" non sono due alimenti. */
const PIATTO = /^\s*(pasta|riso|risi)\s+e\s/i;
const UNISCE = /^(di|del|dello|della|dell|dei|degli|delle|al|allo|alla|all|ai|agli|alle|con|in|da|senza|per)$/i;

/** Divide una scritta senza virgole ("peperoni aglio") solo se ogni pezzo e' un alimento conosciuto; altrimenti la lascia com'e'. */
function dividi(testo) {
  if (NOTI.has(chiave(testo)) || PIATTO.test(testo)) return [testo];
  const p = testo.split(/\s+/);
  const da = i => { // prima i pezzi piu' lunghi: "latte di soia" resta intero
    if (i === p.length) return [];
    if (i && /^(e|ed)$/i.test(p[i])) return i + 1 < p.length ? da(i + 1) : null;
    if (UNISCE.test(p[i])) return null;
    for (let n = Math.min(4, p.length - i); n > 0; n--) if (!/^(e|ed)$/i.test(p[i + n - 1]) && !UNISCE.test(p[i + n - 1]) && NOTI.has(chiave(p.slice(i, i + n).join(' ')))) { const r = da(i + n); if (r) return [p.slice(i, i + n).join(' '), ...r]; }
    return null;
  };
  return da(0) || [testo];
}
/** Elenco di alimenti, senza ripetizioni. */
export function separa(testi) {
  const visti = new Set();
  return testi.flatMap(t => t.split(/[,;\n/+]/)).map(x => x.trim().replace(/\s+/g, ' ')).filter(Boolean).flatMap(dividi).filter(x => { const k = chiave(x) || x; return !visti.has(k) && visti.add(k); });
}
/** Scritte che non corrispondono ad alcun alimento conosciuto o del piano: forse un errore di battitura, e allora non escluderebbero nulla. */
export function sconosciuti(testi, piani) {
  const nomi = piani.flatMap(x => [...x.menu.flatMap(m => m.opzioni.flatMap(o => o.ingredienti)), ...x.scambi.flatMap(s => s.alimenti)]).map(i => i.alimento);
  return testi.filter(t => !NOTI.has(chiave(t)) && !codiceAllergene(t) && !nomi.some(n => contiene(n, t)));
}
