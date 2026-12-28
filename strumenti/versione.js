// Aggiorna VERSIONE in sw.js con l'impronta dei file dell'app.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const radice = new URL('../', import.meta.url);
export function calcola() {
  const sw = readFileSync(new URL('sw.js', radice), 'utf8'), file = JSON.parse(sw.match(/FILE = (\[.*\]);/)[1].replaceAll("'", '"')).filter(f => f !== './');
  const h = createHash('sha256'); for (const f of file) h.update(f).update(readFileSync(new URL(f, radice)));
  return { sw, file, versione: h.digest('hex').slice(0, 12), attuale: sw.match(/VERSIONE = '(\w+)'/)[1] };
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const { sw, versione } = calcola(); writeFileSync(new URL('sw.js', radice), sw.replace(/VERSIONE = '\w+'/, `VERSIONE = '${versione}'`)); console.log(versione);
}
