import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const root = fileURLToPath(new URL('.', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.pdf': 'application/pdf' };
const publicFiles = new Set(['index.html', 'styles.css', 'app.js', 'content-model.js']);
export const databasePath = path.join(root, 'recommendations.sqlite');

const limits = { restaurant: 100, location: 100, dish: 120, note: 500, name: 60 };
async function readTicket(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 8192) return null;
    chunks.push(chunk);
  }
  const data = JSON.parse(Buffer.concat(chunks).toString());
  if (typeof data?.ticketId !== 'string' || !/^[a-f0-9-]{36}$/i.test(data.ticketId)) return null;
  const ticket = { ticketId: data.ticketId };
  for (const [field, max] of Object.entries(limits)) {
    const value = data[field] ?? '';
    if (typeof value !== 'string' || value.length > max || value.includes('\0')) return null;
    ticket[field] = value.trim();
  }
  return ticket.restaurant && ticket.location && ticket.dish ? ticket : null;
}

export function createServer(filename = databasePath) {
  let database;
  const attempts = new Map();
  const server = http.createServer(async (req, res) => {
    if (req.url === '/api/recommendations' && req.method === 'POST') {
      if (req.headers['content-type']?.split(';')[0] !== 'application/json') return res.writeHead(415).end();
      const now = Date.now();
      for (const [ip, window] of attempts) {
        if (window.until <= now) attempts.delete(ip);
      }
      const ip = req.socket.remoteAddress;
      const window = attempts.get(ip) ?? { count: 0, until: now + 60000 };
      attempts.set(ip, window);
      if (++window.count > 10) return res.writeHead(429, { 'Retry-After': '60' }).end();
      try {
        const ticket = await readTicket(req);
        if (!ticket) return res.writeHead(400).end();
        if (!database) {
          database = new DatabaseSync(filename);
          database.exec(`CREATE TABLE IF NOT EXISTS recommendations (
            number INTEGER PRIMARY KEY, ticketId TEXT UNIQUE, created TEXT DEFAULT CURRENT_TIMESTAMP,
            restaurant TEXT, location TEXT, dish TEXT, note TEXT, name TEXT
          )`);
        }
        const result = database.prepare(`INSERT INTO recommendations
          (ticketId, restaurant, location, dish, note, name)
          VALUES ($ticketId, $restaurant, $location, $dish, $note, $name)
          ON CONFLICT(ticketId) DO UPDATE SET ticketId = excluded.ticketId
          RETURNING number`).get(ticket);
        res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(result));
      } catch (error) {
        if (error instanceof SyntaxError) return res.writeHead(400).end();
        console.error('Could not save recommendation', error.code);
        res.writeHead(500).end();
      }
      return;
    }
    try {
      if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405, { Allow: 'GET, HEAD' }); res.end(); return; }
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const file = pathname === '/' ? 'index.html' : pathname.slice(1);
      const target = path.resolve(root, file);
      const inside = target.startsWith(root) && !file.split(/[\\/]/).some(part => part.startsWith('.'));
      const allowed = publicFiles.has(file) || /^(assets|content)\/[a-zA-Z0-9_./-]+$/.test(file);
      if (!inside || !allowed || !types[path.extname(file)]) { res.writeHead(404); res.end('Not found'); return; }
      const body = await readFile(target);
      res.writeHead(200, { 'Content-Type': types[path.extname(file)], 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch (error) { res.writeHead(error instanceof URIError ? 400 : 404); res.end('Not found'); }
  });
  server.on('close', () => database?.close());
  return server;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4173);
  createServer().listen(port, '127.0.0.1', () => console.log(`Wilson’s portfolio: http://localhost:${port}`));
}
