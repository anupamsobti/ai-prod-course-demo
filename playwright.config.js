const { join } = require('node:path');
const { tmpdir } = require('node:os');
module.exports = {
  testDir: './browser',
  use: { baseURL: 'http://127.0.0.1:3107', channel: 'chromium' },
  webServer: { command: 'node server.js --demo', port: 3107, env: { PORT: '3107', WEATHER_DB_PATH: join(tmpdir(), 'weather-browser-' + process.pid + '.sqlite') } },
};
