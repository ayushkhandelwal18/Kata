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

function pastDate(daysAgo) {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('Bookings API (/api/events/:id/book & /api/bookings)', () => {
  let adminToken;
  let userToken;
  let otherUserToken;
  let userId;
  let otherUserId;

  beforeAll(async () => {
    if (!process.env.MONGODB_TEST_URI) {
      throw new Error('MONGODB_TEST_URI must be configured in backend/.env');
    }
    if (process.env.MONGODB_TEST_URI === process.env.MONGODB_URI) {
      throw new Error('MONGODB_TEST_URI must be separate from MONGODB_URI');
    }
    await mongoose.connect(process.env.MONGODB_TEST_URI);

    await Promise.all([User.deleteMany({}), Event.deleteMany({}), Booking.deleteMany({})]);

    const adminHash = await bcrypt.hash('AdminPass123!', 10);
    await User.create({
      name: 'Admin User',
      email: 'booking-admin@example.com',
      passwordHash: adminHash,
      role: 'admin',
    });

    const userHash = await bcrypt.hash('UserPass123!', 10);
    const user1 = await User.create({
      name: 'Alice Buyer',
      email: 'alice-buyer@example.com',
      passwordHash: userHash,
      role: 'user',
    });
    userId = user1._id.toString();

    const user2 = await User.create({
      name: 'Bob Buyer',
      email: 'bob-buyer@example.com',
      passwordHash: userHash,
      role: 'user',
    });
    otherUserId = user2._id.toString();

    const [adminLogin, userLogin, otherLogin] = await Promise.all([
      request(app).post('/api/auth/login').send({
        email: 'booking-admin@example.com',
        password: 'AdminPass123!',
      }),
      request(app).post('/api/auth/login').send({
        email: 'alice-buyer@example.com',
        password: 'UserPass123!',
      }),
      request(app).post('/api/auth/login').send({
        email: 'bob-buyer@example.com',
        password: 'UserPass123!',
      }),
    ]);

    adminToken = adminLogin.body.token;
    userToken = userLogin.body.token;
    otherUserToken = otherLogin.body.token;
  });

  beforeEach(async () => {
    await Promise.all([Event.deleteMany({}), Booking.deleteMany({})]);
  });

  afterAll(async () => {
    await Promise.all([User.deleteMany({}), Event.deleteMany({}), Booking.deleteMany({})]);
    await mongoose.connection.close();
  });

  describe('Authentication', () => {
    it('requires a valid JWT on book, my bookings, and cancel endpoints', async () => {
      const fakeId = new mongoose.Types.ObjectId();

      const bookRes = await request(app).post(`/api/events/${fakeId}/book`).send({ tickets: 1 });
      expect(bookRes.status).toBe(401);

      const meRes = await request(app).get('/api/bookings/me');
      expect(meRes.status).toBe(401);

      const cancelRes = await request(app).post(`/api/bookings/${fakeId}/cancel`);
      expect(cancelRes.status).toBe(401);
    });
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, decrements seatsAvailable, and stores totalPrice at booking time', async () => {
      const event = await Event.create({
        eventCode: 'BOOK-101',
        name: 'Symphony Night',
        venue: 'Grand Hall',
        category: 'concert',
        dateTime: futureDate(10),
        ticketPrice: 75,
        seatsAvailable: 10,
      });

      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({
        id: expect.any(String),
        user: userId,
        tickets: 3,
        totalPrice: 225,
        status: 'confirmed',
      });
      expect(res.body.booking.bookedAt).toBeTruthy();
      expect(res.body.booking.event).toMatchObject({
        id: event._id.toString(),
        eventCode: 'BOOK-101',
        name: 'Symphony Night',
      });

      const updatedEvent = await Event.findById(event._id);
      expect(updatedEvent.seatsAvailable).toBe(7);

      // Updating the event ticketPrice later must not change historical booking totalPrice.
      const updatePriceRes = await request(app)
        .put(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 120 });
      expect(updatePriceRes.status).toBe(200);

      const savedBooking = await Booking.findById(res.body.booking.id);
      expect(savedBooking.totalPrice).toBe(225);
    });

    it('rejects invalid ticket counts (0, -1, 1.5, "2", null, missing) without changing seatsAvailable', async () => {
      const event = await Event.create({
        eventCode: 'BOOK-VAL',
        name: 'Validation Show',
        venue: 'Studio',
        category: 'theatre',
        dateTime: futureDate(5),
        ticketPrice: 40,
        seatsAvailable: 8,
      });

      const invalidPayloads = [
        { tickets: 0 },
        { tickets: -1 },
        { tickets: 1.5 },
        { tickets: '2' },
        { tickets: null },
        {},
      ];

      for (const payload of invalidPayloads) {
        const res = await request(app)
          .post(`/api/events/${event._id}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send(payload);

        expect(res.status).toBe(400);
        expect(res.body.error).toMatch(/ticket/i);
      }

      const unchangedEvent = await Event.findById(event._id);
      expect(unchangedEvent.seatsAvailable).toBe(8);
      expect(await Booking.countDocuments({ event: event._id })).toBe(0);
    });

    it('rejects booking more tickets than seatsAvailable without changing seats', async () => {
      const event = await Event.create({
        eventCode: 'BOOK-CAP',
        name: 'Limited Show',
        venue: 'Small Room',
        category: 'concert',
        dateTime: futureDate(5),
        ticketPrice: 50,
        seatsAvailable: 2,
      });

      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/seats/i);

      const unchangedEvent = await Event.findById(event._id);
      expect(unchangedEvent.seatsAvailable).toBe(2);
      expect(await Booking.countDocuments({ event: event._id })).toBe(0);
    });

    it('rejects booking a past event', async () => {
      const pastEvent = await Event.create({
        eventCode: 'BOOK-PAST',
        name: 'Past Show',
        venue: 'Old Hall',
        category: 'theatre',
        dateTime: pastDate(1),
        ticketPrice: 30,
        seatsAvailable: 10,
      });

      const res = await request(app)
        .post(`/api/events/${pastEvent._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/past|started/i);

      const unchangedEvent = await Event.findById(pastEvent._id);
      expect(unchangedEvent.seatsAvailable).toBe(10);
    });

    it('rejects invalid event IDs (400) and non-existent events (404)', async () => {
      const badIdRes = await request(app)
        .post('/api/events/not-an-id/book')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });
      expect(badIdRes.status).toBe(400);

      const missingRes = await request(app)
        .post(`/api/events/${new mongoose.Types.ObjectId()}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });
      expect(missingRes.status).toBe(404);
    });

    it('prevents overselling under concurrent booking requests using atomic updates and transactions', async () => {
      const event = await Event.create({
        eventCode: 'BOOK-RACE',
        name: 'Hot Ticket Concert',
        venue: 'Arena',
        category: 'concert',
        dateTime: futureDate(12),
        ticketPrice: 100,
        seatsAvailable: 5,
      });

      const responses = await Promise.all(
        Array.from({ length: 5 }, (_, idx) =>
          request(app)
            .post(`/api/events/${event._id}/book`)
            .set('Authorization', `Bearer ${idx % 2 === 0 ? userToken : otherUserToken}`)
            .send({ tickets: 3 })
        )
      );

      const successes = responses.filter((r) => r.status === 201);
      const failures = responses.filter((r) => r.status === 400);

      expect(successes).toHaveLength(1);
      expect(failures).toHaveLength(4);

      const updatedEvent = await Event.findById(event._id);
      expect(updatedEvent.seatsAvailable).toBe(2);

      const bookings = await Booking.find({ event: event._id, status: 'confirmed' });
      expect(bookings).toHaveLength(1);
      expect(bookings[0].tickets).toBe(3);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the logged-in user bookings ordered newest first', async () => {
      const event = await Event.create({
        eventCode: 'ME-101',
        name: 'Tech Expo',
        venue: 'Expo Center',
        category: 'conference',
        dateTime: futureDate(7),
        ticketPrice: 50,
        seatsAvailable: 50,
      });

      await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${otherUserToken}`)
        .send({ tickets: 4 });

      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.bookings).toHaveLength(2);
      expect(res.body.bookings.every((b) => b.user === userId)).toBe(true);
      expect(res.body.bookings.map((b) => b.tickets)).toEqual([2, 1]);
      expect(res.body.bookings[0].event.eventCode).toBe('ME-101');
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('cancels own booking before event starts and returns seats', async () => {
      const event = await Event.create({
        eventCode: 'CAN-101',
        name: 'Theatre Play',
        venue: 'Playhouse',
        category: 'theatre',
        dateTime: futureDate(6),
        ticketPrice: 60,
        seatsAvailable: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.booking.id;

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking.status).toBe('cancelled');

      const updatedEvent = await Event.findById(event._id);
      expect(updatedEvent.seatsAvailable).toBe(10);
    });

    it('rejects double cancellation without refunding seats twice', async () => {
      const event = await Event.create({
        eventCode: 'CAN-DBL',
        name: 'No Double Refund',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureDate(6),
        ticketPrice: 50,
        seatsAvailable: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });
      const bookingId = bookRes.body.booking.id;

      const firstCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(firstCancel.status).toBe(200);

      const secondCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(secondCancel.status).toBe(409);
      expect(secondCancel.body.error).toMatch(/already cancelled/i);

      const updatedEvent = await Event.findById(event._id);
      expect(updatedEvent.seatsAvailable).toBe(10);
    });

    it('prevents another user from cancelling someone else booking', async () => {
      const event = await Event.create({
        eventCode: 'CAN-OWN',
        name: 'Ownership Check',
        venue: 'Hall',
        category: 'sports',
        dateTime: futureDate(6),
        ticketPrice: 30,
        seatsAvailable: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.booking.id;

      const otherCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${otherUserToken}`);
      expect(otherCancel.status).toBe(403);
      expect(otherCancel.body.error).toMatch(/authorized|owner/i);

      const savedBooking = await Booking.findById(bookingId);
      expect(savedBooking.status).toBe('confirmed');
      const updatedEvent = await Event.findById(event._id);
      expect(updatedEvent.seatsAvailable).toBe(8);
    });

    it('rejects cancellation after the event has already started', async () => {
      const event = await Event.create({
        eventCode: 'CAN-LATE',
        name: 'Started Event',
        venue: 'Stadium',
        category: 'sports',
        dateTime: pastDate(1),
        ticketPrice: 40,
        seatsAvailable: 15,
      });

      const booking = await Booking.create({
        user: userId,
        event: event._id,
        tickets: 3,
        totalPrice: 120,
        status: 'confirmed',
      });

      const cancelRes = await request(app)
        .post(`/api/bookings/${booking._id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(400);
      expect(cancelRes.body.error).toMatch(/started|past/i);

      const unchangedBooking = await Booking.findById(booking._id);
      expect(unchangedBooking.status).toBe('confirmed');
      const unchangedEvent = await Event.findById(event._id);
      expect(unchangedEvent.seatsAvailable).toBe(15);
    });

    it('rejects invalid booking ID (400) and non-existent booking (404)', async () => {
      const badRes = await request(app)
        .post('/api/bookings/bad-id/cancel')
        .set('Authorization', `Bearer ${userToken}`);
      expect(badRes.status).toBe(400);

      const missingRes = await request(app)
        .post(`/api/bookings/${new mongoose.Types.ObjectId()}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(missingRes.status).toBe(404);
    });

    it('prevents double-refund under concurrent cancel requests for the same booking', async () => {
      const event = await Event.create({
        eventCode: 'CAN-RACE',
        name: 'Concurrent Cancel',
        venue: 'Arena',
        category: 'concert',
        dateTime: futureDate(8),
        ticketPrice: 50,
        seatsAvailable: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.booking.id;

      const responses = await Promise.all(
        Array.from({ length: 5 }, () =>
          request(app)
            .post(`/api/bookings/${bookingId}/cancel`)
            .set('Authorization', `Bearer ${userToken}`)
        )
      );

      const successes = responses.filter((r) => r.status === 200);
      const conflicts = responses.filter((r) => r.status === 409);

      expect(successes).toHaveLength(1);
      expect(conflicts).toHaveLength(4);

      const updatedEvent = await Event.findById(event._id);
      expect(updatedEvent.seatsAvailable).toBe(10);
    });
  });

  describe('DELETE /api/events/:id with bookings', () => {
    it('blocks deleting an upcoming event that has confirmed bookings', async () => {
      const event = await Event.create({
        eventCode: 'DEL-GUARD',
        name: 'Booked Event',
        venue: 'Hall',
        category: 'conference',
        dateTime: futureDate(10),
        ticketPrice: 90,
        seatsAvailable: 20,
      });

      await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      const deleteRes = await request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(deleteRes.status).toBe(409);
      expect(deleteRes.body.error).toMatch(/confirmed upcoming bookings/i);
      expect(await Event.findById(event._id)).not.toBeNull();
    });

    it('allows deleting an upcoming event when all its bookings are cancelled', async () => {
      const event = await Event.create({
        eventCode: 'DEL-CANCELLED',
        name: 'Cancelled Only Event',
        venue: 'Hall',
        category: 'conference',
        dateTime: futureDate(10),
        ticketPrice: 90,
        seatsAvailable: 20,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      const deleteRes = await request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(deleteRes.status).toBe(200);
      expect(await Event.findById(event._id)).toBeNull();
    });

    it('allows deleting a past event even if it has confirmed bookings', async () => {
      const pastEvent = await Event.create({
        eventCode: 'DEL-PAST',
        name: 'Completed Event',
        venue: 'Hall',
        category: 'concert',
        dateTime: pastDate(2),
        ticketPrice: 50,
        seatsAvailable: 10,
      });

      await Booking.create({
        user: otherUserId,
        event: pastEvent._id,
        tickets: 2,
        totalPrice: 100,
        status: 'confirmed',
      });

      const deleteRes = await request(app)
        .delete(`/api/events/${pastEvent._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(deleteRes.status).toBe(200);
      expect(await Event.findById(pastEvent._id)).toBeNull();
    });
  });
});
