const places = [
  { id: 1, name: 'New Delhi', admin1: 'Delhi', country: 'India', latitude: 28.61, longitude: 77.21 },
  { id: 2, name: 'Singapore', country: 'Singapore', latitude: 1.29, longitude: 103.85 },
  { id: 3, name: 'Oslo', country: 'Norway', latitude: 59.91, longitude: 10.75 },
  { id: 4, name: 'Cairo', country: 'Egypt', latitude: 30.04, longitude: 31.24 },
];

async function openMeteo(base, params) {
  const url = new URL(base);
  url.search = new URLSearchParams(params);
  const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error('Open-Meteo returned ' + response.status);
  return response.json();
}

const live = {
  search: (name) => openMeteo('https://geocoding-api.open-meteo.com/v1/search', {
    name, count: 5, language: 'en',
  }),
  forecast: (params) => openMeteo('https://api.open-meteo.com/v1/forecast', params),
};

const demo = {
  async search(name) {
    const query = name.toLowerCase();
    return { results: places.filter((place) => place.name.toLowerCase().startsWith(query)) };
  },
  async forecast({ latitude, temperature_unit }) {
    const weatherCode = latitude > 50 ? 71 : latitude < 10 ? 63 : latitude > 29 ? 0 : 3;
    const temperature = { 71: -2, 63: 28, 0: 23, 3: 21 }[weatherCode];
    const fahrenheit = temperature_unit === 'fahrenheit';
    const convert = (value) => fahrenheit ? Math.round(value * 1.8 + 32) : value;
    return {
      current: { temperature_2m: convert(temperature), weather_code: weatherCode, wind_speed_10m: 12, wind_gusts_10m: 20 },
      current_units: { temperature_2m: fahrenheit ? '°F' : '°C', wind_speed_10m: 'km/h' },
      daily: {
        time: ['2026-01-15', '2026-01-16', '2026-01-17'],
        weather_code: [weatherCode, 2, 0],
        temperature_2m_max: [temperature + 2, temperature + 4, temperature + 3].map(convert),
        temperature_2m_min: [temperature - 4, temperature - 2, temperature - 3].map(convert),
      },
    };
  },
};

module.exports = { live, demo };
