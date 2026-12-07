const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createApp } = require('../server');
test('forecast keeps each low with its date', async t => {
  const server = createApp({ mode: 'demo', databasePath: ':memory:' }); server.listen(0, '127.0.0.1');
  await once(server, 'listening'); t.after(() => new Promise(resolve => server.close(resolve)));
  const r = await fetch(`http://127.0.0.1:${server.address().port}/api/forecast?lat=28.61&lon=77.21`);
  assert.equal(r.status, 200);
  assert.deepEqual((await r.json()).days.map(d => [d.date, d.low]), [['2026-01-15',17],['2026-01-16',19],['2026-01-17',18]]);
});
