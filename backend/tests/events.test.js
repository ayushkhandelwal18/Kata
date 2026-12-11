const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const app = require('../src/app');
const User = require('../src/models/User');
const Event = require('../src/models/Event');

function futureDate(daysAhead) {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

function pastDate(daysAgo) {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('Events API (/api/events)', () => {
  let adminToken;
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

    const adminHash = await bcrypt.hash('AdminPass123!', 10);
    await User.create({
      name: 'Admin User',
      email: 'admin@example.com',
      passwordHash: adminHash,
      role: 'admin',
    });

    const userHash = await bcrypt.hash('UserPass123!', 10);
    await User.create({
      name: 'Standard User',
      email: 'user@example.com',
      passwordHash: userHash,
      role: 'user',
    });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'AdminPass123!',
    });
    adminToken = adminLogin.body.token;

    const userLogin = await request(app).post('/api/auth/login').send({
      email: 'user@example.com',
      password: 'UserPass123!',
    });
    userToken = userLogin.body.token;
  });

  beforeEach(async () => {
    await Event.deleteMany({});
  });

  afterAll(async () => {
    await Promise.all([User.deleteMany({}), Event.deleteMany({})]);
    await mongoose.connection.close();
  });

  describe('Authentication and authorization middleware', () => {
    it('rejects requests without a JWT token with 401', async () => {
      const res = await request(app).get('/api/events');
      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/token|auth/i);
    });

    it('rejects requests with an invalid JWT token with 401', async () => {
      const res = await request(app)
        .get('/api/events')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/token|invalid/i);
    });

    it('forbids non-admin users from admin event endpoints with 403', async () => {
      const event = await Event.create({
        eventCode: 'CONF-100',
        name: 'JS Conf',
        venue: 'Main Hall',
        category: 'conference',
        dateTime: futureDate(5),
        ticketPrice: 100,
        seatsAvailable: 50,
      });

      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'NEW-101',
          name: 'Blocked Event',
          venue: 'Hall',
          category: 'concert',
          dateTime: futureDate(10),
          ticketPrice: 50,
          seatsAvailable: 20,
        });
      expect(createRes.status).toBe(403);

      const updateRes = await request(app)
        .put(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked Name' });
      expect(updateRes.status).toBe(403);

      const deleteRes = await request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(deleteRes.status).toBe(403);

      const seatsRes = await request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 10 });
      expect(seatsRes.status).toBe(403);
    });
  });

  describe('POST /api/events', () => {
    it('creates a new event as admin and stores eventCode uppercase', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'rock-2026',
          name: 'Rock Night',
          venue: 'City Arena',
          category: 'concert',
          dateTime: futureDate(7),
          ticketPrice: 75.5,
          seatsAvailable: 200,
        });

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        id: expect.any(String),
        eventCode: 'ROCK-2026',
        name: 'Rock Night',
        venue: 'City Arena',
        category: 'concert',
        ticketPrice: 75.5,
        seatsAvailable: 200,
      });

      const saved = await Event.findById(res.body.event.id);
      expect(saved.eventCode).toBe('ROCK-2026');
    });

    it('rejects duplicate eventCode case-insensitively with 409', async () => {
      await Event.create({
        eventCode: 'CONF-01',
        name: 'Original Event',
        venue: 'Hall A',
        category: 'conference',
        dateTime: futureDate(5),
        ticketPrice: 120,
        seatsAvailable: 100,
      });

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'conf-01',
          name: 'Duplicate Code Event',
          venue: 'Hall B',
          category: 'conference',
          dateTime: futureDate(10),
          ticketPrice: 90,
          seatsAvailable: 80,
        });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/event code/i);
    });

    it('validates required fields and numeric constraints with 400', async () => {
      const missingRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Incomplete' });
      expect(missingRes.status).toBe(400);

      const negativePriceRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'BAD-PRICE',
          name: 'Negative Price',
          venue: 'Arena',
          category: 'sports',
          dateTime: futureDate(3),
          ticketPrice: -10,
          seatsAvailable: 50,
        });
      expect(negativePriceRes.status).toBe(400);

      const floatSeatsRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'BAD-SEATS',
          name: 'Float Seats',
          venue: 'Arena',
          category: 'sports',
          dateTime: futureDate(3),
          ticketPrice: 20,
          seatsAvailable: 10.5,
        });
      expect(floatSeatsRes.status).toBe(400);

      const badDateRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'BAD-DATE',
          name: 'Bad Date',
          venue: 'Arena',
          category: 'sports',
          dateTime: 'not-a-date',
          ticketPrice: 20,
          seatsAvailable: 10,
        });
      expect(badDateRes.status).toBe(400);
    });
  });

  describe('GET /api/events and GET /api/events/:id', () => {
    it('returns only upcoming events sorted by dateTime ascending', async () => {
      await Event.create([
        {
          eventCode: 'PAST-1',
          name: 'Past Show',
          venue: 'Old Theatre',
          category: 'theatre',
          dateTime: pastDate(2),
          ticketPrice: 40,
          seatsAvailable: 10,
        },
        {
          eventCode: 'FUT-LATER',
          name: 'Later Show',
          venue: 'Grand Hall',
          category: 'concert',
          dateTime: futureDate(10),
          ticketPrice: 80,
          seatsAvailable: 100,
        },
        {
          eventCode: 'FUT-SOON',
          name: 'Soon Show',
          venue: 'Studio',
          category: 'theatre',
          dateTime: futureDate(2),
          ticketPrice: 50,
          seatsAvailable: 30,
        },
      ]);

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(2);
      expect(res.body.events.map((e) => e.eventCode)).toEqual(['FUT-SOON', 'FUT-LATER']);
    });

    it('gets a single event by valid ID and rejects invalid or missing IDs', async () => {
      const created = await Event.create({
        eventCode: 'SINGLE-1',
        name: 'Solo Event',
        venue: 'Main Stage',
        category: 'concert',
        dateTime: futureDate(4),
        ticketPrice: 60,
        seatsAvailable: 40,
      });

      const okRes = await request(app)
        .get(`/api/events/${created._id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(okRes.status).toBe(200);
      expect(okRes.body.event.eventCode).toBe('SINGLE-1');

      const invalidRes = await request(app)
        .get('/api/events/not-a-valid-id')
        .set('Authorization', `Bearer ${userToken}`);
      expect(invalidRes.status).toBe(400);
      expect(invalidRes.body.error).toMatch(/invalid/i);

      const missingId = new mongoose.Types.ObjectId();
      const notFoundRes = await request(app)
        .get(`/api/events/${missingId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(notFoundRes.status).toBe(404);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('updates event details, uppercases code, and allows keeping own eventCode', async () => {
      const event = await Event.create({
        eventCode: 'UPD-1',
        name: 'Old Name',
        venue: 'Old Venue',
        category: 'conference',
        dateTime: futureDate(6),
        ticketPrice: 100,
        seatsAvailable: 50,
      });

      const res = await request(app)
        .put(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'upd-1',
          name: 'Updated Name',
          ticketPrice: 125,
        });

      expect(res.status).toBe(200);
      expect(res.body.event.eventCode).toBe('UPD-1');
      expect(res.body.event.name).toBe('Updated Name');
      expect(res.body.event.ticketPrice).toBe(125);
    });

    it('rejects updating eventCode to a code owned by another event (case-insensitive)', async () => {
      const first = await Event.create({
        eventCode: 'FIRST-1',
        name: 'First',
        venue: 'Hall A',
        category: 'sports',
        dateTime: futureDate(3),
        ticketPrice: 30,
        seatsAvailable: 20,
      });
      const second = await Event.create({
        eventCode: 'SECOND-2',
        name: 'Second',
        venue: 'Hall B',
        category: 'sports',
        dateTime: futureDate(4),
        ticketPrice: 40,
        seatsAvailable: 20,
      });

      const res = await request(app)
        .put(`/api/events/${second._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'first-1' });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/event code/i);

      const unchanged = await Event.findById(second._id);
      expect(unchanged.eventCode).toBe('SECOND-2');
      expect(first.eventCode).toBe('FIRST-1');
    });

    it('rejects invalid IDs, missing events, and invalid field updates', async () => {
      const event = await Event.create({
        eventCode: 'VAL-1',
        name: 'Valid',
        venue: 'Venue',
        category: 'theatre',
        dateTime: futureDate(5),
        ticketPrice: 50,
        seatsAvailable: 30,
      });

      const badIdRes = await request(app)
        .put('/api/events/bad-id')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'New' });
      expect(badIdRes.status).toBe(400);

      const missingRes = await request(app)
        .put(`/api/events/${new mongoose.Types.ObjectId()}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'New' });
      expect(missingRes.status).toBe(404);

      const invalidPriceRes = await request(app)
        .put(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: -5 });
      expect(invalidPriceRes.status).toBe(400);

      const invalidSeatsRes = await request(app)
        .put(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seatsAvailable: 3.2 });
      expect(invalidSeatsRes.status).toBe(400);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('deletes an event by ID as admin', async () => {
      const event = await Event.create({
        eventCode: 'DEL-1',
        name: 'To Delete',
        venue: 'Arena',
        category: 'concert',
        dateTime: futureDate(8),
        ticketPrice: 60,
        seatsAvailable: 100,
      });

      const res = await request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(await Event.findById(event._id)).toBeNull();
    });

    it('returns 400 for invalid ID and 404 for non-existent event', async () => {
      const badIdRes = await request(app)
        .delete('/api/events/invalid-id')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(badIdRes.status).toBe(400);

      const missingRes = await request(app)
        .delete(`/api/events/${new mongoose.Types.ObjectId()}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(missingRes.status).toBe(404);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('adds a whole positive number of seats to an event', async () => {
      const event = await Event.create({
        eventCode: 'SEATS-1',
        name: 'Expandable Show',
        venue: 'Stadium',
        category: 'sports',
        dateTime: futureDate(5),
        ticketPrice: 45,
        seatsAvailable: 20,
      });

      const res = await request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });

      expect(res.status).toBe(200);
      expect(res.body.event.seatsAvailable).toBe(70);

      const updated = await Event.findById(event._id);
      expect(updated.seatsAvailable).toBe(70);
    });

    it('rejects invalid seat counts without modifying seatsAvailable', async () => {
      const event = await Event.create({
        eventCode: 'SEATS-2',
        name: 'Fixed Show',
        venue: 'Stadium',
        category: 'sports',
        dateTime: futureDate(5),
        ticketPrice: 45,
        seatsAvailable: 20,
      });

      for (const invalidSeats of [0, -5, 2.5, '10', null, undefined]) {
        const res = await request(app)
          .post(`/api/events/${event._id}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send(invalidSeats === undefined ? {} : { seats: invalidSeats });

        expect(res.status).toBe(400);
        expect(res.body.error).toMatch(/seats/i);
      }

      const unchanged = await Event.findById(event._id);
      expect(unchanged.seatsAvailable).toBe(20);
    });

    it('returns 400 for invalid ID and 404 for non-existent event', async () => {
      const badIdRes = await request(app)
        .post('/api/events/not-an-id/add-seats')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 10 });
      expect(badIdRes.status).toBe(400);

      const missingRes = await request(app)
        .post(`/api/events/${new mongoose.Types.ObjectId()}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 10 });
      expect(missingRes.status).toBe(404);
    });
  });
});
