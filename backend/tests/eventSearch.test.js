const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const app = require('../src/app');
const User = require('../src/models/User');
const Event = require('../src/models/Event');

describe('Events Search API (GET /api/events/search)', () => {
  let userToken;

  beforeAll(async () => {
    if (!process.env.MONGODB_TEST_URI) {
      throw new Error('MONGODB_TEST_URI must be configured in backend/.env');
    }
    if (process.env.MONGODB_TEST_URI === process.env.MONGODB_URI) {
      throw new Error('MONGODB_TEST_URI must be separate from MONGODB_URI');
    }
    await mongoose.connect(process.env.MONGODB_TEST_URI);

    await Promise.all([User.deleteMany({}), Event.deleteMany({})]);

    const userHash = await bcrypt.hash('UserPass123!', 10);
    await User.create({
      name: 'Search User',
      email: 'searchuser@example.com',
      passwordHash: userHash,
      role: 'user',
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'searchuser@example.com',
      password: 'UserPass123!',
    });
    userToken = loginRes.body.token;
  });

  beforeEach(async () => {
    await Event.deleteMany({});

    await Event.create([
      {
        eventCode: 'PAST-CONCERT',
        name: 'Past Rock Festival',
        venue: 'City Arena',
        category: 'concert',
        dateTime: new Date('2020-05-10T18:00:00.000Z'),
        ticketPrice: 50,
        seatsAvailable: 100,
      },
      {
        eventCode: 'ROCK-ARENA',
        name: 'Summer Rock Festival',
        venue: 'City Arena',
        category: 'concert',
        dateTime: new Date('2028-06-15T20:30:00.000Z'),
        ticketPrice: 100,
        seatsAvailable: 200,
      },
      {
        eventCode: 'JAZZ-CLUB',
        name: 'Midnight Jazz Night',
        venue: 'Blue Note Hall',
        category: 'concert',
        dateTime: new Date('2028-06-16T19:00:00.000Z'),
        ticketPrice: 60,
        seatsAvailable: 80,
      },
      {
        eventCode: 'TECH-CONF',
        name: 'Cloud Architecture Summit',
        venue: 'Convention Center',
        category: 'conference',
        dateTime: new Date('2028-07-01T09:00:00.000Z'),
        ticketPrice: 250,
        seatsAvailable: 300,
      },
      {
        eventCode: 'DERBY-MATCH',
        name: 'City Derby Finals',
        venue: 'National Stadium',
        category: 'sports',
        dateTime: new Date('2028-06-15T14:00:00.000Z'),
        ticketPrice: 40,
        seatsAvailable: 500,
      },
    ]);
  });

  afterAll(async () => {
    await Promise.all([User.deleteMany({}), Event.deleteMany({})]);
    await mongoose.connection.close();
  });

  it('requires authentication', async () => {
    const res = await request(app).get('/api/events/search');
    expect(res.status).toBe(401);
  });

  it('matches /search route before /:id and never returns past events', async () => {
    const res = await request(app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(4);
    expect(res.body.events.map((e) => e.eventCode)).not.toContain('PAST-CONCERT');
  });

  it('filters by name and venue case-insensitively with partial matches', async () => {
    const nameRes = await request(app)
      .get('/api/events/search?name=rock')
      .set('Authorization', `Bearer ${userToken}`);

    expect(nameRes.status).toBe(200);
    expect(nameRes.body.events.map((e) => e.eventCode)).toEqual(['ROCK-ARENA']);

    const venueRes = await request(app)
      .get('/api/events/search?venue=blue%20note')
      .set('Authorization', `Bearer ${userToken}`);

    expect(venueRes.status).toBe(200);
    expect(venueRes.body.events.map((e) => e.eventCode)).toEqual(['JAZZ-CLUB']);
  });

  it('handles regex special characters safely in name/venue filters', async () => {
    const res = await request(app)
      .get('/api/events/search?name=Rock+(Live)')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events).toEqual([]);
  });

  it('filters by category case-insensitively', async () => {
    const res = await request(app)
      .get('/api/events/search?category=CONCERT')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events.map((e) => e.eventCode)).toEqual(['ROCK-ARENA', 'JAZZ-CLUB']);
  });

  it('filters by date range, never returns past events even if startDate is in the past, and includes entire date-only endDate day', async () => {
    const res = await request(app)
      .get('/api/events/search?startDate=2020-01-01&endDate=2028-06-15')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events.map((e) => e.eventCode)).toEqual(['DERBY-MATCH', 'ROCK-ARENA']);
  });

  it('filters by price range and supports combined filters', async () => {
    const priceRes = await request(app)
      .get('/api/events/search?minPrice=50&maxPrice=150')
      .set('Authorization', `Bearer ${userToken}`);

    expect(priceRes.status).toBe(200);
    expect(priceRes.body.events.map((e) => e.eventCode)).toEqual(['ROCK-ARENA', 'JAZZ-CLUB']);

    const combinedRes = await request(app)
      .get('/api/events/search?category=concert&venue=arena&minPrice=80&maxPrice=120')
      .set('Authorization', `Bearer ${userToken}`);

    expect(combinedRes.status).toBe(200);
    expect(combinedRes.body.events.map((e) => e.eventCode)).toEqual(['ROCK-ARENA']);
  });

  it('rejects invalid date or price query parameters with 400', async () => {
    const badStartDate = await request(app)
      .get('/api/events/search?startDate=invalid-date')
      .set('Authorization', `Bearer ${userToken}`);
    expect(badStartDate.status).toBe(400);

    const invertedDateRange = await request(app)
      .get('/api/events/search?startDate=2028-07-01&endDate=2028-06-01')
      .set('Authorization', `Bearer ${userToken}`);
    expect(invertedDateRange.status).toBe(400);

    const badPrice = await request(app)
      .get('/api/events/search?minPrice=-10')
      .set('Authorization', `Bearer ${userToken}`);
    expect(badPrice.status).toBe(400);

    const invertedPriceRange = await request(app)
      .get('/api/events/search?minPrice=200&maxPrice=100')
      .set('Authorization', `Bearer ${userToken}`);
    expect(invertedPriceRange.status).toBe(400);
  });
});
