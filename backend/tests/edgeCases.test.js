const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const app = require('../src/app');
const User = require('../src/models/User');
const Event = require('../src/models/Event');
const Booking = require('../src/models/Booking');
const { seedAdmin } = require('../src/services/seedService');
const errorHandler = require('../src/middleware/errorHandler');

function futureDate(daysAhead) {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

describe('Edge Cases & Coverage Gaps', () => {
  let userToken;
  let userId;

  beforeAll(async () => {
    if (!process.env.MONGODB_TEST_URI) {
      throw new Error('MONGODB_TEST_URI must be configured in backend/.env');
    }
    if (process.env.MONGODB_TEST_URI === process.env.MONGODB_URI) {
      throw new Error('MONGODB_TEST_URI must be separate from MONGODB_URI');
    }
    await mongoose.connect(process.env.MONGODB_TEST_URI);

    await Promise.all([User.deleteMany({}), Event.deleteMany({}), Booking.deleteMany({})]);

    const userHash = await bcrypt.hash('UserPass123!', 10);
    const user = await User.create({
      name: 'Edge User',
      email: 'edge-user@example.com',
      passwordHash: userHash,
      role: 'user',
    });
    userId = user._id.toString();

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'edge-user@example.com',
      password: 'UserPass123!',
    });
    userToken = loginRes.body.token;
  });

  beforeEach(async () => {
    await Promise.all([Event.deleteMany({}), Booking.deleteMany({})]);
  });

  afterAll(async () => {
    await Promise.all([User.deleteMany({}), Event.deleteMany({}), Booking.deleteMany({})]);
    await mongoose.connection.close();
  });

  it('returns 404 for unknown API routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/not found/i);
  });

  it('rejects empty Bearer token and JWT with malformed payload', async () => {
    const emptyBearer = await request(app)
      .get('/api/events')
      .set('Authorization', 'Bearer   ');
    expect(emptyBearer.status).toBe(401);

    const badPayloadToken = jwt.sign({ id: 'not-an-objectid', role: 'user' }, process.env.JWT_SECRET);
    const badPayloadRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${badPayloadToken}`);
    expect(badPayloadRes.status).toBe(401);
  });

  it('handles sold-out events, free events, and decimal ticketPrice precision', async () => {
    const soldOut = await Event.create({
      eventCode: 'SOLD-0',
      name: 'Sold Out Show',
      venue: 'Club',
      category: 'concert',
      dateTime: futureDate(5),
      ticketPrice: 25,
      seatsAvailable: 0,
    });

    const soldOutRes = await request(app)
      .post(`/api/events/${soldOut._id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(soldOutRes.status).toBe(400);
    expect(soldOutRes.body.error).toMatch(/seats/i);

    const decimalEvent = await Event.create({
      eventCode: 'DEC-1999',
      name: 'Decimal Price Show',
      venue: 'Hall',
      category: 'theatre',
      dateTime: futureDate(5),
      ticketPrice: 19.99,
      seatsAvailable: 10,
    });

    const decRes = await request(app)
      .post(`/api/events/${decimalEvent._id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });
    expect(decRes.status).toBe(201);
    expect(decRes.body.booking.totalPrice).toBe(59.97);

    const freeEvent = await Event.create({
      eventCode: 'FREE-0',
      name: 'Community Meetup',
      venue: 'Park',
      category: 'conference',
      dateTime: futureDate(5),
      ticketPrice: 0,
      seatsAvailable: 10,
    });

    const freeRes = await request(app)
      .post(`/api/events/${freeEvent._id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(freeRes.status).toBe(201);
    expect(freeRes.body.booking.totalPrice).toBe(0);
  });

  it('handles GET /api/bookings/me gracefully when a referenced past event has been deleted', async () => {
    const pastEvent = await Event.create({
      eventCode: 'OLD-DEL',
      name: 'Deleted Past Event',
      venue: 'Old Hall',
      category: 'concert',
      dateTime: new Date(Date.now() - 86400000),
      ticketPrice: 40,
      seatsAvailable: 5,
    });

    await Booking.create({
      user: userId,
      event: pastEvent._id,
      tickets: 2,
      totalPrice: 80,
      status: 'confirmed',
    });

    await Event.deleteOne({ _id: pastEvent._id });

    const meRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.bookings).toHaveLength(1);
    expect(meRes.body.bookings[0].event).toBeNull();
  });

  it('supports future startDate, explicit-time endDate, and single-bound price filters in search', async () => {
    await Event.create([
      {
        eventCode: 'SRCH-EARLY',
        name: 'Early Show',
        venue: 'Hall',
        category: 'concert',
        dateTime: new Date('2028-06-15T12:00:00.000Z'),
        ticketPrice: 30,
        seatsAvailable: 20,
      },
      {
        eventCode: 'SRCH-LATE',
        name: 'Late Show',
        venue: 'Hall',
        category: 'concert',
        dateTime: new Date('2028-06-15T20:00:00.000Z'),
        ticketPrice: 150,
        seatsAvailable: 20,
      },
    ]);

    const futureStartRes = await request(app)
      .get('/api/events/search?startDate=2028-06-15T15:00:00.000Z')
      .set('Authorization', `Bearer ${userToken}`);
    expect(futureStartRes.status).toBe(200);
    expect(futureStartRes.body.events.map((e) => e.eventCode)).toEqual(['SRCH-LATE']);

    const explicitEndRes = await request(app)
      .get('/api/events/search?endDate=2028-06-15T15:00:00.000Z')
      .set('Authorization', `Bearer ${userToken}`);
    expect(explicitEndRes.status).toBe(200);
    expect(explicitEndRes.body.events.map((e) => e.eventCode)).toEqual(['SRCH-EARLY']);

    const minOnlyRes = await request(app)
      .get('/api/events/search?minPrice=100')
      .set('Authorization', `Bearer ${userToken}`);
    expect(minOnlyRes.status).toBe(200);
    expect(minOnlyRes.body.events.map((e) => e.eventCode)).toEqual(['SRCH-LATE']);

    const maxOnlyRes = await request(app)
      .get('/api/events/search?maxPrice=50')
      .set('Authorization', `Bearer ${userToken}`);
    expect(maxOnlyRes.status).toBe(200);
    expect(maxOnlyRes.body.events.map((e) => e.eventCode)).toEqual(['SRCH-EARLY']);
  });

  it('promotes an existing non-admin user to admin when seedAdmin runs', async () => {
    const hash = await bcrypt.hash('Promote123!', 10);
    await User.create({
      name: 'Future Admin',
      email: 'promote-admin@example.com',
      passwordHash: hash,
      role: 'user',
    });

    const result = await seedAdmin({
      email: 'promote-admin@example.com',
      password: 'Promote123!',
    });

    expect(result.created).toBe(false);
    expect(result.user.role).toBe('admin');
  });

  it('maps Mongoose ValidationError, duplicate key error, and unexpected errors in errorHandler', () => {
    const createResMock = () => {
      const res = {
        statusCode: null,
        body: null,
        status(code) {
          this.statusCode = code;
          return this;
        },
        json(payload) {
          this.body = payload;
          return this;
        },
      };
      return res;
    };

    const valRes = createResMock();
    errorHandler({ name: 'ValidationError', message: 'Invalid field' }, {}, valRes, () => {});
    expect(valRes.statusCode).toBe(400);
    expect(valRes.body).toEqual({ error: 'Invalid field' });

    const dupRes = createResMock();
    errorHandler({ code: 11000 }, {}, dupRes, () => {});
    expect(dupRes.statusCode).toBe(409);

    const genericRes = createResMock();
    errorHandler(new Error('Database connection string leaked'), {}, genericRes, () => {});
    expect(genericRes.statusCode).toBe(500);
    expect(genericRes.body).toEqual({ error: 'Internal server error' });
  });
});
