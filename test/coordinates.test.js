const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createApp } = require('../server');
test('both weather routes reject missing and blank coordinates, accepting zero', async t => {
  const server = createApp({ mode: 'demo', databasePath: ':memory:' });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  for (const route of ['current', 'forecast']) {
    for (const query of ['lat=&lon=77', 'lat=%20&lon=77', 'lon=77', 'lat=28', 'lat=28&lon=', 'lat=28&lon=%20']) {
      const r = await fetch(`http://127.0.0.1:${server.address().port}/api/${route}?${query}`);
      assert.equal(r.status, 400, route + '?' + query); assert.equal(typeof (await r.json()).error, 'string');
    }
    const r = await fetch(`http://127.0.0.1:${server.address().port}/api/${route}?lat=0&lon=0`);
    assert.equal(r.status, 200); assert.ok(await r.json());
  }
});
