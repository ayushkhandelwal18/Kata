const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const app = require('../src/app');
const User = require('../src/models/User');
const Event = require('../src/models/Event');
const Booking = require('../src/models/Booking');

function futureDate(daysAhead) {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

describe('Admin Event Bookings (GET /api/events/:id/bookings) & ticketsSold', () => {
  let adminToken;
  let userToken;
  let adminId;
  let userOneId;
  let userTwoId;

  beforeAll(async () => {
    if (!process.env.MONGODB_TEST_URI) {
      throw new Error('MONGODB_TEST_URI must be configured in backend/.env');
    }
    if (process.env.MONGODB_TEST_URI === process.env.MONGODB_URI) {
      throw new Error('MONGODB_TEST_URI must be separate from MONGODB_URI');
    }
    await mongoose.connect(process.env.MONGODB_TEST_URI);

    await Promise.all([User.deleteMany({}), Event.deleteMany({}), Booking.deleteMany({})]);

    const hash = await bcrypt.hash('Pass123!', 10);
    const admin = await User.create({
      name: 'Admin Manager',
      email: 'evbookings-admin@example.com',
      passwordHash: hash,
      role: 'admin',
    });
    adminId = admin._id.toString();

    const u1 = await User.create({
      name: 'Kavya Rao',
      email: 'kavya@example.com',
      passwordHash: hash,
      role: 'user',
    });
    userOneId = u1._id.toString();

    const u2 = await User.create({
      name: 'Dev Patel',
      email: 'dev@example.com',
      passwordHash: hash,
      role: 'user',
    });
    userTwoId = u2._id.toString();

    const [adminLogin, userLogin] = await Promise.all([
      request(app).post('/api/auth/login').send({
        email: 'evbookings-admin@example.com',
        password: 'Pass123!',
      }),
      request(app).post('/api/auth/login').send({
        email: 'kavya@example.com',
        password: 'Pass123!',
      }),
    ]);

    adminToken = adminLogin.body.token;
    userToken = userLogin.body.token;
  });

  beforeEach(async () => {
    await Promise.all([Event.deleteMany({}), Booking.deleteMany({})]);
  });

  afterAll(async () => {
    await Promise.all([User.deleteMany({}), Event.deleteMany({}), Booking.deleteMany({})]);
    await mongoose.connection.close();
  });

  it('rejects unauthenticated (401), non-admin (403), invalid ID (400), and missing event (404)', async () => {
    const validMissingId = new mongoose.Types.ObjectId();

    const unauthRes = await request(app).get(`/api/events/${validMissingId}/bookings`);
    expect(unauthRes.status).toBe(401);

    const forbiddenRes = await request(app)
      .get(`/api/events/${validMissingId}/bookings`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbiddenRes.status).toBe(403);

    const invalidIdRes = await request(app)
      .get('/api/events/not-a-valid-id/bookings')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invalidIdRes.status).toBe(400);

    const notFoundRes = await request(app)
      .get(`/api/events/${validMissingId}/bookings`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(notFoundRes.status).toBe(404);
  });

  it('returns bookings with user name/email, totals excluding cancelled, and never returns password data', async () => {
    const event = await Event.create({
      eventCode: 'REV-101',
      name: 'Revenue Test Concert',
      venue: 'NCPA, Mumbai',
      category: 'concert',
      dateTime: futureDate(10),
      ticketPrice: 1200,
      seatsAvailable: 20,
    });

    await Booking.create([
      {
        user: userOneId,
        event: event._id,
        tickets: 3,
        totalPrice: 3600,
        bookedAt: new Date(Date.now() - 3600000),
        status: 'confirmed',
      },
      {
        user: userTwoId,
        event: event._id,
        tickets: 2,
        totalPrice: 2400,
        bookedAt: new Date(Date.now() - 1800000),
        status: 'confirmed',
      },
      {
        user: adminId,
        event: event._id,
        tickets: 4,
        totalPrice: 4800,
        bookedAt: new Date(),
        status: 'cancelled',
      },
    ]);

    const res = await request(app)
      .get(`/api/events/${event._id}/bookings`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.totalConfirmedTickets).toBe(5);
    expect(res.body.totalRevenue).toBe(6000);
    expect(res.body.bookings).toHaveLength(3);

    for (const booking of res.body.bookings) {
      expect(booking.user).toEqual({
        id: expect.any(String),
        name: expect.any(String),
        email: expect.any(String),
      });
      expect(booking.user.passwordHash).toBeUndefined();
      expect(booking.user.password).toBeUndefined();
      expect(booking.tickets).toEqual(expect.any(Number));
      expect(booking.totalPrice).toEqual(expect.any(Number));
      expect(booking.bookedAt).toBeTruthy();
      expect(['confirmed', 'cancelled']).toContain(booking.status);
    }

    // Verify GET /api/events includes ticketsSold (confirmed only)
    const listRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    const listedEvent = listRes.body.events.find((e) => e.id === event._id.toString());
    expect(listedEvent.ticketsSold).toBe(5);
  });

  it('allows admin users to book, view my bookings, and cancel their own booking', async () => {
    const event = await Event.create({
      eventCode: 'ADM-BOOK',
      name: 'Admin Patron Show',
      venue: 'Prithvi Theatre, Mumbai',
      category: 'theatre',
      dateTime: futureDate(6),
      ticketPrice: 500,
      seatsAvailable: 10,
    });

    const bookRes = await request(app)
      .post(`/api/events/${event._id}/book`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tickets: 2 });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.booking.user).toBe(adminId);

    const meRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.bookings).toHaveLength(1);

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('cancelled');
  });
});
