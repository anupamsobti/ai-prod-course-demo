const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { createApp } = require('../server');
test('saved cities HTTP contract and validation', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'weather-http-'));
  const server = createApp({ mode: 'demo', databasePath: join(dir, 'test.sqlite') });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(async () => { await new Promise(resolve => server.close(resolve)); rmSync(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${server.address().port}/api/saved-cities`;
  const city = { id: 1, name: 'New Delhi', region: 'Delhi', country: 'India', latitude: 28.61, longitude: 77.21 };
  const post = body => fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  assert.deepEqual(await (await fetch(base)).json(), { cities: [] });
  for (const invalid of ['{', null, {}, { ...city, id: 0 }, { ...city, name: ' ' }, { ...city, region: null }, { ...city, latitude: 91 }, { ...city, longitude: '77' }]) {
    const r = await post(invalid); assert.equal(r.status, 400); assert.equal(typeof (await r.json()).error, 'string');
  }
  let r = await post(city); assert.equal(r.status, 201); assert.deepEqual(await r.json(), city);
  assert.equal((await post(city)).status, 409);
  assert.equal((await post({ ...city, id: 2 })).status, 201);
  assert.deepEqual((await (await fetch(base)).json()).cities.map(c => c.id), [1,2]);
  r = await fetch(base + '/1', { method: 'DELETE' }); assert.equal(r.status, 204); assert.equal(await r.text(), '');
  assert.equal((await fetch(base + '/1', { method: 'DELETE' })).status, 404);
  for (const id of ['abc','0','-1','1.5']) assert.equal((await fetch(base + '/' + id, { method: 'DELETE' })).status, 400);
  assert.equal((await fetch(base, { method: 'PUT' })).status, 405);
  assert.equal((await fetch(base + '/2')).status, 405);
});
