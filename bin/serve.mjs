// The page on this machine: npm start
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), port = Number(process.env.PORT ?? 2127);
const type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2' };
createServer(async (req, res) => {
  try { const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)), f = join(root, path.endsWith('/') ? `${path}index.html` : path); res.setHeader('content-type', type[extname(f)] ?? 'application/octet-stream').end(await readFile(f)); }
  catch { res.writeHead(404).end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/`));
