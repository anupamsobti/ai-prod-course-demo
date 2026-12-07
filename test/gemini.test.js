const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createGemini } = require('../gemini');
const { createApp } = require('../server');
test('Gemini transport keeps key in header, caps output and parses answer', async () => {
  const ask = createGemini({ apiKey: 'test-only-key', model: 'test-model', fetchImpl: async (url, options) => {
    assert.ok(!url.includes('test-only-key')); assert.equal(options.headers['x-goog-api-key'], 'test-only-key');
    const body = JSON.parse(options.body); assert.equal(body.generationConfig.maxOutputTokens, 512);
    assert.match(body.contents[0].parts[0].text, /New Delhi/);
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ thought: true, text: 'hidden' }, { text: 'Wear a light layer.' }] } }] }) };
  }});
  assert.deepEqual(await ask({ city: 'New Delhi' }), { answer: 'Wear a light layer.', model: 'test-model' });
  await assert.rejects(createGemini({ apiKey: '' })({}), error => error.status === 503);
  await assert.rejects(createGemini({ apiKey: 'test', fetchImpl: async () => ({ ok: false, status: 429 }) })({}), error => error.status === 429);
  await assert.rejects(createGemini({ apiKey: 'test', fetchImpl: async () => ({ ok: true, json: async () => ({}) }) })({}), /no answer/);
});
test('assistant HTTP validates, fetches trusted forecast and limits repeat calls', async t => {
  const server = createApp({ mode: 'demo', databasePath: ':memory:', assistant: async context => {
    assert.equal(context.mode, 'demo'); assert.equal(context.city, 'New Delhi');
    assert.equal(context.weather.current.temperature_2m, 21);
    return { answer: 'Demo forecast: a light layer is suitable.', model: 'mock-gemini' };
  }});
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/api/assistant`;
  const post = body => fetch(url, { method: 'POST', body: JSON.stringify(body) });
  const body = { city: 'New Delhi', latitude: 28.61, longitude: 77.21, units: 'celsius', question: 'What should I wear?' };
  assert.equal((await fetch(url)).status, 405);
  for (const invalid of [null, {}, { ...body, latitude: '28' }, { ...body, question: ' ' }, { ...body, question: 'x'.repeat(281) }]) assert.equal((await post(invalid)).status, 400);
  const response = await post(body); assert.equal(response.status, 200); assert.equal((await response.json()).model, 'mock-gemini');
  assert.equal((await post(body)).status, 429);
});
test('missing API key is an actionable HTTP 503', async t => {
  const server = createApp({ mode: 'demo', databasePath: ':memory:', assistant: createGemini({ apiKey: '' }) });
  server.listen(0, '127.0.0.1'); await once(server, 'listening'); t.after(() => new Promise(resolve => server.close(resolve)));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/assistant`, { method: 'POST', body: JSON.stringify({ city: 'New Delhi', latitude: 28.61, longitude: 77.21, units: 'celsius', question: 'Umbrella?' }) });
  assert.equal(response.status, 503); assert.match((await response.json()).error, /GEMINI_API_KEY/);
});
