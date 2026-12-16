import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from '../server.mjs';
import { mapsUrl, normalizeBurgers, webUrl } from '../content-model.js';

test('burger content preserves three ranks with or without configured destination links', async () => {
  const data = JSON.parse(await readFile(new URL('../content/site-content.json', import.meta.url)));
  const burgers = normalizeBurgers(data.burgers);
  assert.deepEqual(burgers.map(burger => burger.rank), [1, 2, 3]);
  for (const burger of burgers) {
    const sourceUrl = data.burgers.find(pick => pick.rank === burger.rank)?.googleMapsUrl;
    assert.equal(burger.maps, sourceUrl ? new URL(sourceUrl).href : null);
  }
  const placeholders = normalizeBurgers(null);
  assert.deepEqual(placeholders.map(burger => burger.rank), [1, 2, 3]);
  assert.ok(placeholders.every(burger => burger.maps === null));
});
test('map links accept real Google Maps destinations and reject lookalike hosts and scripts', () => {
  for (const url of ['https://www.google.com/maps/search/?api=1&query=burger', 'https://maps.app.goo.gl/example']) assert.ok(mapsUrl(url));
  for (const url of ['javascript:alert(1)', 'https://google.com.evil.test/maps/test', 'https://example.com', null]) assert.equal(mapsUrl(url), null);
  assert.equal(webUrl('data:text/html,hello'), null);
});
test('local server serves the page, content, artwork, and fonts while keeping private files inaccessible', async () => {
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    for (const file of ['/', '/styles.css', '/app.js', '/content-model.js', '/content/site-content.json', '/assets/burger-ingredients.png', '/assets/lilita-one.ttf', '/assets/dm-sans-400.ttf']) {
      const response = await fetch(base + file); assert.equal(response.status, 200, file); assert.ok((await response.arrayBuffer()).byteLength > 0, file);
    }
    for (const file of ['/README.md', '/server.mjs', '/.git/config', '/%2e%2e%5cpackage.json']) assert.equal((await fetch(base + file)).status, 404, file);
    assert.equal((await fetch(base, { method: 'POST' })).status, 405);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('recommendations are validated, saved once across retries, and private', async t => {
  const { mkdtemp, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { DatabaseSync } = await import('node:sqlite');
  const directory = await mkdtemp(join(tmpdir(), 'burger-ticket-'));
  const filename = join(directory, 'recommendations.sqlite');
  const server = createServer(filename);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await rm(directory, { recursive: true });
  });
  const order = { ticketId: crypto.randomUUID(), restaurant: ' Test Cafe ', location: 'Brooklyn', dish: 'Soup' };
  async function send(data) {
    const response = await fetch(base + '/api/recommendations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return { status: response.status, body: await response.text() };
  }
  assert.equal((await send({ ...order, dish: '  ' })).status, 400);
  assert.equal((await send({ ...order, note: 'x'.repeat(501) })).status, 400);
  const first = await send(order);
  assert.equal(first.status, 200);
  assert.equal(JSON.parse(first.body).number, 1);
  assert.deepEqual(await send(order), first);
  assert.equal((await fetch(base + '/recommendations.sqlite')).status, 404);
  assert.equal((await fetch(base + '/api/recommendations')).status, 404);
  const database = new DatabaseSync(filename, { readOnly: true });
  try {
    const rows = database.prepare('SELECT * FROM recommendations').all();
    assert.equal(rows.length, 1);
    assert.equal(rows[0].restaurant, 'Test Cafe');
  } finally { database.close(); }
  for (let i = 0; i < 6; i++) await send(order);
  assert.equal((await send(order)).status, 429);
});
