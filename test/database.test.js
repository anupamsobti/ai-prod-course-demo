const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { openCities } = require('../saved-cities');
const city = { id: 1, name: 'New Delhi', region: 'Delhi', country: 'India', latitude: 28.61, longitude: 77.21 };
test('fresh file, save, reopen, duplicate and persistent delete', t => {
  const dir = mkdtempSync(join(tmpdir(), 'weather-db-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'cities.sqlite');
  let db = openCities(file);
  try { assert.deepEqual(db.list(), []); db.save(city); } finally { db.close(); }
  db = openCities(file);
  try {
    assert.deepEqual(db.list(), [city]); assert.throws(() => db.save(city));
    assert.equal(db.remove(1), true); assert.equal(db.remove(1), false);
  } finally { db.close(); }
  db = openCities(file); try { assert.deepEqual(db.list(), []); } finally { db.close(); }
});
