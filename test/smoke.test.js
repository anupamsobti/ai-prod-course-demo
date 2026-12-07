const assert = require('node:assert/strict');
const { once } = require('node:events');
const { test } = require('node:test');
const { createApp } = require('../server');

test('the demo server exposes weather and API documentation', async (t) => {
  const server = createApp({ mode: 'demo', databasePath: ':memory:' });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;

  const response = await fetch(origin + '/api/health');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok', mode: 'demo' });

  const docs = await fetch(origin + '/docs');
  assert.equal(docs.status, 200);
  assert.match(await docs.text(), /id="swagger-ui"/);

  const specification = await fetch(origin + '/openapi.json');
  assert.equal(specification.status, 200);
  const { paths } = await specification.json();
  assert.deepEqual(Object.keys(paths).sort(), [
    '/api/assistant', '/api/current', '/api/forecast', '/api/health', '/api/locations', '/api/saved-cities', '/api/saved-cities/{id}',
  ]);
  for (const path of ['/api/current', '/api/forecast', '/api/health', '/api/locations', '/api/saved-cities']) assert.ok(paths[path].get);
  assert.ok(paths['/api/saved-cities'].post);
  assert.ok(paths['/api/assistant'].post);
  assert.ok(paths['/api/saved-cities/{id}'].delete);
});
