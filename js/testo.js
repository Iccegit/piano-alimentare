// Confronto fra nomi di alimenti: senza accenti, maiuscole, preposizioni e differenze singolare/plurale.
const VUOTE = new Set(['di','del','dello','della','dei','degli','delle','al','allo','alla','ai','agli','alle','all','dell','con','e','ed','a','in','per','da','il','lo','la','i','gli','le','un','una','o','d','l']);
// Parole che perderebbero la distinzione togliendo la vocale finale (pesca/pesce, grana/grano, polpa/polpo).
const ECCEZIONI = { pesca: 'pescafrutto', pesche: 'pescafrutto', grana: 'granaformaggio', polpa: 'polpataglio', polpe: 'polpataglio' };

export function parole(s) {
  return String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .split(/[^a-z0-9]+/).filter(p => p && !VUOTE.has(p));
}
export function radice(p) {
  if (Object.hasOwn(ECCEZIONI, p)) return ECCEZIONI[p];
  const r = p.replace(/(i[aeo]|h?[aeiou])$/, '');
  return r || p;
}
export const radici = s => parole(s).map(radice);
export const chiave = s => radici(s).join(' ');

/** Vero se `frase` compare, parola per parola, dentro `testo`. */
export function contiene(testo, frase) {
  const f = chiave(frase);
  return f !== '' && ` ${chiave(testo)} `.includes(` ${f} `);
}
export function togli(testo, frasi) {
  let t = ` ${chiave(testo)} `;
  for (const f of frasi) t = t.split(` ${chiave(f)} `).join(' | ');
  return t;
}
