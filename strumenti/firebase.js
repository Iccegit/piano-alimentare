// Scarica le librerie ufficiali di Firebase dal registro npm in js/firebase. Uso: node strumenti/firebase.js 13.5.1
// Stanno nell'app perche' funzioni senza rete e la CSP non debba ammettere altri siti.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const versione = process.argv[2]; if (!/^\d+\.\d+\.\d+$/.test(versione || '')) throw new Error('Indica la versione, es. 13.5.1');
const dir = mkdtempSync(join(tmpdir(), 'firebase-')), qui = new URL('../js/firebase/', import.meta.url);
const nome = execFileSync('npm', ['pack', 'firebase@' + versione, '--silent'], { cwd: dir, encoding: 'utf8' }).trim(); // npm ne controlla l'impronta
execFileSync('tar', ['xzf', nome, ...['app', 'auth', 'firestore'].map(f => `package/firebase-${f}.js`)], { cwd: dir });
mkdirSync(qui, { recursive: true });
for (const f of ['app', 'auth', 'firestore']) {
  const t = readFileSync(join(dir, `package/firebase-${f}.js`), 'utf8').replaceAll(`"https://www.gstatic.com/firebasejs/${versione}/firebase-app.js"`, '"./firebase-app.js"').replace(/\n?\/\/# sourceMappingURL=.*\s*$/, '\n');
  writeFileSync(new URL(`firebase-${f}.js`, qui), `// Firebase ${versione}, Google LLC, licenza Apache-2.0 (https://www.apache.org/licenses/LICENSE-2.0). Copiato da strumenti/firebase.js: non modificare.\n` + t);
}
