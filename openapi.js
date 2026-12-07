const string = { type: 'string' };
const number = { type: 'number' };
const integer = { type: 'integer' };
const object = (properties) => ({ type: 'object', required: Object.keys(properties), properties });
const array = (items) => ({ type: 'array', items });
const query = (name, schema, description, required = true) => ({
  name, in: 'query', required, description, schema,
});

function response(description, schema) {
  return { description, content: { 'application/json': { schema } } };
}

function get(summary, schema, parameters = []) {
  const responses = { 200: response('Successful request', schema) };
  if (parameters.length) {
    const error = object({ error: string });
    responses[400] = response('Invalid query parameters', error);
    responses[502] = response('Weather provider unavailable', error);
  }
  return { get: { summary, parameters, responses } };
}

const weatherParameters = [
  query('lat', { ...number, minimum: -90, maximum: 90, example: 28.61 }, 'Latitude in degrees.'),
  query('lon', { ...number, minimum: -180, maximum: 180, example: 77.21 }, 'Longitude in degrees.'),
  query('units', { ...string, enum: ['celsius', 'fahrenheit'], default: 'celsius' }, 'Temperature unit.', false),
];
const citySchema = object({
  id: { ...integer, minimum: 1, example: 1 },
  name: { ...string, minLength: 1, pattern: '\\S', example: 'New Delhi' },
  region: { ...string, example: 'Delhi' }, country: { ...string, example: 'India' },
  latitude: { ...number, minimum: -90, maximum: 90, example: 28.61 },
  longitude: { ...number, minimum: -180, maximum: 180, example: 77.21 },
});
const errorSchema = object({ error: string });

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Weather Lab API',
    version: '1.0.0',
    description: 'Expected behavior for the four Weather Lab endpoints. Use Try it out to compare the running app with this contract.',
  },
  paths: {
    '/api/assistant': { post: {
      summary: 'Ask Gemini about the selected city forecast',
      requestBody: { required: true, content: { 'application/json': { schema: object({
        city: { ...string, minLength: 1, maxLength: 100 },
        latitude: { ...number, minimum: -90, maximum: 90 },
        longitude: { ...number, minimum: -180, maximum: 180 },
        units: { ...string, enum: ['celsius', 'fahrenheit'] },
        question: { ...string, minLength: 1, maxLength: 280 },
      }) } } },
      responses: {
        200: response('Gemini answer with weather mode', object({ answer: string, model: string, mode: { ...string, enum: ['demo', 'live'] } })),
        400: response('Invalid JSON or fields', errorSchema), 429: response('Rate limit or provider quota', errorSchema),
        502: response('Weather or AI provider unavailable', errorSchema), 503: response('Server API key not configured', errorSchema),
      },
    } },
    '/api/saved-cities': {
      get: { summary: 'List saved cities by ID ascending', responses: { 200: response('Saved cities', object({ cities: array(citySchema) })) } },
      post: {
        summary: 'Save a city',
        requestBody: { required: true, content: { 'application/json': { schema: citySchema } } },
        responses: { 201: response('Saved city', citySchema), 400: response('Invalid JSON or city fields', errorSchema), 409: response('City already saved', errorSchema) },
      },
    },
    '/api/saved-cities/{id}': { delete: {
      summary: 'Delete a saved city', parameters: [{ name: 'id', in: 'path', required: true, schema: { ...integer, minimum: 1 } }],
      responses: { 204: { description: 'Deleted; empty body' }, 400: response('Invalid ID', errorSchema), 404: response('City absent', errorSchema) },
    } },
    '/api/health': get('Check whether the server is running', object({
      status: { ...string, enum: ['ok'] }, mode: { ...string, enum: ['live', 'demo'] },
    })),
    '/api/locations': get('Search for matching cities', object({
      locations: array(object({
        id: integer, name: string, region: string, country: string, latitude: number, longitude: number,
      })),
    }), [query('q', { ...string, minLength: 2, maxLength: 80, example: 'New Delhi' }, 'City name, trimmed before validation.')]),
    '/api/current': get('Read current weather conditions', object({
      temperature: number, unit: string, weatherCode: integer, windSpeed: number, windUnit: string,
      windGust: { ...number, nullable: true, description: 'Wind gust speed in km/h; null when unavailable.' },
    }), weatherParameters),
    '/api/forecast': get('Read the three-day forecast', object({
      unit: string,
      days: array(object({ date: { ...string, format: 'date' }, weatherCode: integer, high: number, low: number })),
    }), weatherParameters),
  },
};
