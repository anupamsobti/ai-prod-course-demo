const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createApp } = require('../server');
const { demo } = require('../weather');
for (const missing of [false, true]) test('wind gust contract; unavailable=' + missing, async t => {
  const provider = { ...demo, async forecast(params) {
    assert.match(params.current, /wind_gusts_10m/);
    const result = await demo.forecast(params);
    if (missing) delete result.current.wind_gusts_10m;
    return result;
  }};
  const server = createApp({ mode: 'demo', provider, databasePath: ':memory:' }); server.listen(0, '127.0.0.1');
  await once(server, 'listening'); t.after(() => new Promise(resolve => server.close(resolve)));
  const r = await fetch(`http://127.0.0.1:${server.address().port}/api/current?lat=28.61&lon=77.21`);
  assert.equal(r.status, 200); const body = await r.json();
  assert.equal(body.windGust, missing ? null : 20); assert.equal(body.windUnit, 'km/h');
});
