// serve.ts — Static server for local playtesting (Node 22, standard library only).
// Serves game/ on http://localhost:8080 so the entry can be played in desktop
// Chrome with no build step: `node serve.ts` (or `node serve.ts --port 8123`).
// Development convenience only: it sends the MIME types a browser game needs
// and refuses any path that climbs out of game/.
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameRoot = resolve(fileURLToPath(new URL('./game', import.meta.url)));
const portArg = process.argv.indexOf('--port');
const wanted = portArg === -1 ? 8080 : Number(process.argv[portArg + 1]);
const port = Number.isInteger(wanted) && wanted > 0 && wanted < 65536 ? wanted : 8080;

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};

createServer((request, response) => {
  try {
    const url = new URL(request.url ?? '/', 'http://localhost');
    let rel = normalize(decodeURIComponent(url.pathname)).replace(/^[/\\]+/, '');
    if (rel === '') rel = 'index.html';
    const file = join(gameRoot, rel);
    if (!file.startsWith(gameRoot + sep) && file !== gameRoot) {
      response.writeHead(403); response.end('forbidden'); return;
    }
    const stat = statSync(file);
    if (!stat.isFile()) { response.writeHead(404); response.end('not found'); return; }
    response.writeHead(200, { 'content-type': MIME_TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404); response.end('not found');
  }
}).listen(port, () => {
  console.log(`OJEK NUSANTARA served at http://localhost:${port}/ — open it in desktop Chrome.`);
});
