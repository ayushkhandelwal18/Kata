const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const request = require('supertest');
const app = require('../src/app');

describe('CORS Configuration via CORS_ORIGIN', () => {
  const originalCorsOrigin = process.env.CORS_ORIGIN;

  afterEach(() => {
    if (originalCorsOrigin === undefined) {
      delete process.env.CORS_ORIGIN;
    } else {
      process.env.CORS_ORIGIN = originalCorsOrigin;
    }
  });

  it('allows requests from configured CORS_ORIGIN', async () => {
    process.env.CORS_ORIGIN = 'http://localhost:5173,https://tickets.example.com';

    const res = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'https://tickets.example.com')
      .set('Access-Control-Request-Method', 'POST');

    expect(res.headers['access-control-allow-origin']).toBe('https://tickets.example.com');
  });

  it('does not set Access-Control-Allow-Origin for disallowed origins', async () => {
    process.env.CORS_ORIGIN = 'http://localhost:5173';

    const res = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'https://evil.example.com')
      .set('Access-Control-Request-Method', 'POST');

    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});
