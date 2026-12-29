// Sinovlar uchun kichik statik server (Python yoki boshqa dastur kerak emas)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8' };
// change: faylni o'zgartirib berish (masalan, "yangi versiya"ni sinash uchun), headers: qo'shimcha sarlavhalar
export function serve(root, port = 0, { change = (p, body) => body, headers = {} } = {}) {
  const srv = http.createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(root, path.normalize(p));
    if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
    try { const body = change(p, await readFile(file)); res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', ...headers }); res.end(body); }
    catch { res.writeHead(404); res.end('not found'); }
  });
  return new Promise(ok => srv.listen(port, '127.0.0.1', () => ok({ url: `http://localhost:${srv.address().port}/`, close: () => srv.close() })));
}
