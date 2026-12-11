// Tiny static server for local preview: node scripts/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = Number(process.argv[2] || process.env.PORT || 8077);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = normalize(join(root, path === '/' ? 'index.html' : path));
  const allowed = ['index.html', 'learn.html', 'styles.css', 'tokens.css', 'theme.js', 'base.css', 'app.js', 'learn.js', 'content.js'];
  const rel = file.slice(root.length);
  if (!file.startsWith(root) || !(allowed.includes(rel) || rel.startsWith('data/'))) { res.writeHead(404).end('Not found'); return; }
  try { res.writeHead(200, { 'Content-Type': types[extname(file)] || 'text/plain' }).end(await readFile(file)); }
  catch { res.writeHead(404).end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`));
