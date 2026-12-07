const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { live, demo } = require('./weather');
const openapi = require('./openapi');
const { openCities } = require('./saved-cities');
const { createGemini } = require('./gemini');
const page = readFileSync(join(__dirname, 'index.html'));

const assets = new Map([
  ['/', ['text/html', page]],
  ['/docs', ['text/html', page]],
  ['/openapi.json', ['application/json', JSON.stringify(openapi)]],
  ['/style.css', ['text/css', readFileSync(join(__dirname, 'style.css'))]],
]);

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function parseWeatherQuery(query) {
  const lat = query.get('lat');
  const lon = query.get('lon');
  const units = query.get('units') ?? 'celsius';
  if (lat === null || lon === null || !lat.trim() || !lon.trim() ||
      !Number.isFinite(Number(lat)) || Math.abs(Number(lat)) > 90 ||
      !Number.isFinite(Number(lon)) || Math.abs(Number(lon)) > 180 ||
      !['celsius', 'fahrenheit'].includes(units)) {
    return null;
  }
  return { latitude: Number(lat), longitude: Number(lon), temperature_unit: units };
}

function createApp({ mode = 'live', provider = mode === 'demo' ? demo : live,
  databasePath = join(__dirname, 'data', 'weather.sqlite'), assistant = createGemini() } = {}) {
  const cities = openCities(databasePath);
  let aiBusy = false;
  let lastAiRequest = 0;
  const routes = new Map([
    ['/api/health', async (_query, res) => json(res, 200, { status: 'ok', mode })],
    ['/api/locations', async (query, res) => {
      const name = (query.get('q') ?? '').trim();
      if (name.length < 2 || name.length > 80) {
        return json(res, 400, { error: 'Enter a city name of 2 to 80 characters.' });
      }
      const data = await provider.search(name);
      const locations = (data.results ?? []).map(({ id, name, admin1, country, latitude, longitude }) =>
        ({ id, name, region: admin1 ?? '', country: country ?? '', latitude, longitude }));
      json(res, 200, { locations });
    }],
    ['/api/current', async (query, res) => {
      const params = parseWeatherQuery(query);
      if (!params) return json(res, 400, { error: 'Supply valid lat, lon and units.' });
      const data = await provider.forecast({
        ...params, current: 'temperature_2m,weather_code,wind_speed_10m,wind_gusts_10m', forecast_days: 1,
      });
      json(res, 200, {
        temperature: data.current.temperature_2m,
        unit: data.current_units.temperature_2m,
        weatherCode: data.current.weather_code,
        windSpeed: data.current.wind_speed_10m,
        windUnit: data.current_units.wind_speed_10m,
        windGust: Number.isFinite(data.current.wind_gusts_10m) ? data.current.wind_gusts_10m : null,
      });
    }],
    ['/api/forecast', async (query, res) => {
      const params = parseWeatherQuery(query);
      if (!params) return json(res, 400, { error: 'Supply valid lat, lon and units.' });
      const data = await provider.forecast({
        ...params, daily: 'weather_code,temperature_2m_max,temperature_2m_min',
        timezone: 'auto', forecast_days: 3,
      });
      json(res, 200, {
        unit: params.temperature_unit === 'fahrenheit' ? '°F' : '°C',
        days: data.daily.time.map((date, index) => ({
          date,
          weatherCode: data.daily.weather_code[index],
          high: data.daily.temperature_2m_max[index],
          low: data.daily.temperature_2m_min[index],
        })),
      });
    }],
  ]);

  const server = createServer(async (req, res) => {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost');
    if (pathname === '/api/assistant') {
      if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return json(res, 405, { error: 'Use POST for this route.' }); }
      try {
        let raw = '';
        for await (const chunk of req) { raw += chunk; if (Buffer.byteLength(raw) > 4096) return json(res, 400, { error: 'Request too large.' }); }
        let body;
        try { body = JSON.parse(raw); } catch { return json(res, 400, { error: 'Invalid JSON.' }); }
        if (!body || typeof body.question !== 'string' || !body.question.trim() || body.question.length > 280 ||
            typeof body.city !== 'string' || !body.city.trim() || body.city.length > 100 ||
            !Number.isFinite(body.latitude) || Math.abs(body.latitude) > 90 ||
            !Number.isFinite(body.longitude) || Math.abs(body.longitude) > 180 ||
            !['celsius', 'fahrenheit'].includes(body.units)) return json(res, 400, { error: 'Supply a city, valid coordinates, units and a question of 1–280 characters.' });
        if (aiBusy || Date.now() - lastAiRequest < 10000) return json(res, 429, { error: 'Wait 10 seconds between assistant requests.' });
        aiBusy = true;
        try {
          const weather = await provider.forecast({ latitude: body.latitude, longitude: body.longitude,
            temperature_unit: body.units, current: 'temperature_2m,weather_code,wind_speed_10m',
            daily: 'weather_code,temperature_2m_max,temperature_2m_min', timezone: 'auto', forecast_days: 3 });
          const result = await assistant({ city: body.city, question: body.question.trim(), mode, weather });
          lastAiRequest = Date.now();
          return json(res, 200, { ...result, mode });
        } finally { aiBusy = false; }
      } catch (error) {
        return json(res, [429, 503, 502].includes(error.status) ? error.status : 502,
          { error: error.status ? error.message : 'The weather assistant is unavailable. Please try again.' });
      }
    }
    if (pathname === '/api/saved-cities' || /^\/api\/saved-cities\/[^/]+$/.test(pathname)) {
      const collection = pathname === '/api/saved-cities';
      const allowed = collection ? ['GET', 'POST'] : ['DELETE'];
      if (!allowed.includes(req.method)) {
        res.setHeader('Allow', allowed.join(', '));
        return json(res, 405, { error: 'Method not allowed.' });
      }
      try {
        if (req.method === 'GET') return json(res, 200, { cities: cities.list() });
        if (req.method === 'DELETE') {
          const raw = pathname.split('/').pop();
          const id = Number(raw);
          if (!/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(id)) return json(res, 400, { error: 'Supply a positive integer city ID.' });
          if (!cities.remove(id)) return json(res, 404, { error: 'City not found.' });
          res.writeHead(204); return res.end();
        }
        let body = '';
        for await (const chunk of req) {
          body += chunk;
          if (Buffer.byteLength(body) > 65536) return json(res, 400, { error: 'Request body too large.' });
        }
        let city;
        try { city = JSON.parse(body); } catch { return json(res, 400, { error: 'Invalid JSON.' }); }
        if (!city || !Number.isSafeInteger(city.id) || city.id <= 0 ||
            typeof city.name !== 'string' || !city.name.trim() ||
            typeof city.region !== 'string' || typeof city.country !== 'string' ||
            !Number.isFinite(city.latitude) || Math.abs(city.latitude) > 90 ||
            !Number.isFinite(city.longitude) || Math.abs(city.longitude) > 180) {
          return json(res, 400, { error: 'Supply valid city fields.' });
        }
        const { id, name, region, country, latitude, longitude } = city;
        const saved = { id, name, region, country, latitude, longitude };
        try { cities.save(saved); } catch (error) {
          if (error.errcode === 1555 || error.errcode === 2067) return json(res, 409, { error: 'City already saved.' });
          throw error;
        }
        return json(res, 201, saved);
      } catch (error) {
        console.error(error.message);
        return json(res, 500, { error: 'Saved cities are temporarily unavailable.' });
      }
    }
    const route = routes.get(pathname);
    const asset = assets.get(pathname);
    if (!route && !asset) return json(res, 404, { error: 'Route not found.' });
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      return json(res, 405, { error: 'Use GET for this route.' });
    }
    if (asset) {
      res.writeHead(200, { 'Content-Type': asset[0] + '; charset=utf-8' });
      return res.end(asset[1]);
    }
    try {
      await route(searchParams, res);
    } catch (error) {
      console.error(error.message);
      json(res, 502, { error: 'Weather data is temporarily unavailable. Try again shortly.' });
    }
  });
  server.on('close', () => cities.close());
  return server;
}

if (require.main === module) {
  const mode = process.argv.includes('--demo') ? 'demo' : 'live';
  const port = Number(process.env.PORT ?? 3000);
  const server = createApp({ mode, databasePath: process.env.WEATHER_DB_PATH || join(__dirname, 'data', 'weather.sqlite') });
  server.listen(port, '127.0.0.1', () => {
    console.log('Weather Lab (' + mode + ') at http://127.0.0.1:' + server.address().port);
  });
}

module.exports = { createApp };
