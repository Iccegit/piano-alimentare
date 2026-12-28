// Server locale per provare l'app: npm run avvia, poi http://localhost:8080
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, normalize, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const base = fileURLToPath(new URL('../', import.meta.url)), tipi = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const porta = Number(process.env.PORTA || 8080);
createServer(async (q, r) => {
  const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname));
  try { const f = join(base, p.endsWith('/') ? p + 'index.html' : p), t = await readFile(f); r.writeHead(200, { 'content-type': tipi[extname(f)] || 'application/octet-stream' }).end(t); }
  catch { r.writeHead(404).end(); }
}).listen(porta, '127.0.0.1', () => console.log('http://localhost:' + porta));
