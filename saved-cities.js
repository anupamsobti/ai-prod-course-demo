const { DatabaseSync } = require('node:sqlite');
const { mkdirSync } = require('node:fs');
const { dirname } = require('node:path');

function openCities(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`CREATE TABLE IF NOT EXISTS saved_cities (
    id INTEGER PRIMARY KEY CHECK(id > 0), name TEXT NOT NULL CHECK(length(trim(name)) > 0),
    region TEXT NOT NULL, country TEXT NOT NULL,
    latitude REAL NOT NULL CHECK(latitude BETWEEN -90 AND 90),
    longitude REAL NOT NULL CHECK(longitude BETWEEN -180 AND 180)
  )`);
  const list = db.prepare('SELECT * FROM saved_cities ORDER BY id ASC');
  const save = db.prepare('INSERT INTO saved_cities (id,name,region,country,latitude,longitude) VALUES (?,?,?,?,?,?)');
  const remove = db.prepare('DELETE FROM saved_cities WHERE id = ?');
  return {
    list: () => list.all().map(row => ({ ...row })),
    save(city) { save.run(city.id, city.name, city.region, city.country, city.latitude, city.longitude); return city; },
    remove: id => remove.run(id).changes > 0,
    close: () => db.close(),
  };
}
module.exports = { openCities };
