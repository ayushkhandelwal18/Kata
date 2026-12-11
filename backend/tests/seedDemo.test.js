const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const User = require('../src/models/User');
const Event = require('../src/models/Event');
const Booking = require('../src/models/Booking');
const { seedDemo, DEMO_EVENTS, DEMO_USERS } = require('../src/services/seedDemoService');

const EXPECTED_CATEGORIES = [
  'movies',
  'concert',
  'comedy',
  'theatre',
  'sports',
  'conference',
  'workshop',
];

describe('Demo Seed Service (seed:demo)', () => {
  const referenceDate = new Date('2026-12-11T12:00:00.000Z');
  const demoPassword = 'DemoUserPass123!';

  beforeAll(async () => {
    if (!process.env.MONGODB_TEST_URI) {
      throw new Error('MONGODB_TEST_URI must be configured in backend/.env');
    }
    if (process.env.MONGODB_TEST_URI === process.env.MONGODB_URI) {
      throw new Error('MONGODB_TEST_URI must be separate from MONGODB_URI');
    }
    await mongoose.connect(process.env.MONGODB_TEST_URI);
  });

  beforeEach(async () => {
    await Promise.all([User.deleteMany({}), Event.deleteMany({}), Booking.deleteMany({})]);
  });

  afterAll(async () => {
    await Promise.all([User.deleteMany({}), Event.deleteMany({}), Booking.deleteMany({})]);
    await mongoose.connection.close();
  });

  it('seeds 36 events across 7 Indian-venue categories, 4 users, and 4-6 valid bookings per user', async () => {
    const summary = await seedDemo({ userPassword: demoPassword, referenceDate });

    expect(summary.eventsCreated).toBe(36);
    expect(summary.usersCreated).toBe(4);
    expect(summary.bookingsCreated).toBeGreaterThanOrEqual(16);
    expect(summary.bookingsCreated).toBeLessThanOrEqual(24);

    const events = await Event.find({});
    expect(events).toHaveLength(36);

    const categoriesPresent = new Set(events.map((e) => e.category));
    for (const cat of EXPECTED_CATEGORIES) {
      expect(categoriesPresent.has(cat)).toBe(true);
    }

    const upcomingEvents = events.filter((e) => e.dateTime > referenceDate);
    const pastEvents = events.filter((e) => e.dateTime <= referenceDate);
    expect(upcomingEvents).toHaveLength(28);
    expect(pastEvents).toHaveLength(8);

    const soldOutUpcoming = upcomingEvents.filter((e) => e.seatsAvailable === 0);
    const lowSeatUpcoming = upcomingEvents.filter(
      (e) => e.seatsAvailable >= 1 && e.seatsAvailable <= 5
    );
    expect(soldOutUpcoming).toHaveLength(2);
    expect(lowSeatUpcoming.length).toBeGreaterThanOrEqual(3);

    const indianCities = [
      'Mumbai',
      'Bengaluru',
      'New Delhi',
      'Gurugram',
      'Hyderabad',
      'Chennai',
      'Kolkata',
      'Pune',
      'Ahmedabad',
      'Jaipur',
      'Kochi',
    ];
    for (const event of events) {
      expect(indianCities.some((city) => event.venue.includes(city))).toBe(true);
      expect(event.ticketPrice).toBeGreaterThan(0);

      // Verify realistic IST showtime between 10:00 AM and 10:00 PM IST (UTC+5:30).
      const istDate = new Date(event.dateTime.getTime() + 5.5 * 60 * 60 * 1000);
      const istHour = istDate.getUTCHours();
      expect(istHour).toBeGreaterThanOrEqual(10);
      expect(istHour).toBeLessThanOrEqual(22);
    }

    const users = await User.find({});
    expect(users).toHaveLength(4);
    for (const user of users) {
      expect(user.email).toMatch(/@example\.com$/);
      expect(user.role).toBe('user');
      expect(await bcrypt.compare(demoPassword, user.passwordHash)).toBe(true);

      const userBookings = await Booking.find({ user: user._id }).populate('event');
      expect(userBookings.length).toBeGreaterThanOrEqual(4);
      expect(userBookings.length).toBeLessThanOrEqual(6);

      for (const booking of userBookings) {
        expect(booking.totalPrice).toBe(
          Number((booking.event.ticketPrice * booking.tickets).toFixed(2))
        );
        expect(booking.bookedAt.getTime()).toBeLessThan(booking.event.dateTime.getTime());
      }
    }

    const allBookings = await Booking.find({});
    expect(allBookings.some((b) => b.status === 'cancelled')).toBe(true);
    expect(allBookings.some((b) => b.status === 'confirmed')).toBe(true);

    // Verify seat counts equal initialSeats minus confirmed bookings for every seeded event.
    for (const def of DEMO_EVENTS) {
      const dbEvent = events.find((e) => e.eventCode === def.eventCode);
      const confirmedForEvent = allBookings.filter(
        (b) => b.event.toString() === dbEvent._id.toString() && b.status === 'confirmed'
      );
      const confirmedTickets = confirmedForEvent.reduce((sum, b) => sum + b.tickets, 0);
      expect(dbEvent.seatsAvailable).toBe(def.initialSeats - confirmedTickets);
    }
  });

  it('is idempotent when run twice and never deletes non-demo data', async () => {
    const existingUser = await User.create({
      name: 'Preexisting User',
      email: 'existing-non-demo@example.com',
      passwordHash: await bcrypt.hash('KeepMe123!', 10),
      role: 'user',
    });
    const existingEvent = await Event.create({
      eventCode: 'CUSTOM-KEEP-1',
      name: 'User Created Show',
      venue: 'Custom Hall, Mumbai',
      category: 'concert',
      dateTime: new Date(referenceDate.getTime() + 15 * 86400000),
      ticketPrice: 500,
      seatsAvailable: 42,
    });
    const existingBooking = await Booking.create({
      user: existingUser._id,
      event: existingEvent._id,
      tickets: 2,
      totalPrice: 1000,
      bookedAt: referenceDate,
      status: 'confirmed',
    });

    const first = await seedDemo({ userPassword: demoPassword, referenceDate });
    expect(first.eventsCreated).toBe(36);
    expect(first.usersCreated).toBe(4);
    expect(first.bookingsCreated).toBeGreaterThanOrEqual(16);

    const second = await seedDemo({ userPassword: demoPassword, referenceDate });
    expect(second.eventsCreated).toBe(0);
    expect(second.usersCreated).toBe(0);
    expect(second.bookingsCreated).toBe(0);

    expect(await User.countDocuments({})).toBe(4 + 1);
    expect(await Event.countDocuments({})).toBe(36 + 1);
    expect(await Booking.countDocuments({})).toBe(first.bookingsCreated + 1);

    expect(await User.findById(existingUser._id)).not.toBeNull();
    expect(await Event.findById(existingEvent._id)).not.toBeNull();
    expect(await Booking.findById(existingBooking._id)).not.toBeNull();

    // Also verify demo user email list has 4 Indian names
    expect(DEMO_USERS).toHaveLength(4);
  });

  it('updates existing demo event showtimes to IST hours on rerun without modifying seats or non-demo data', async () => {
    await seedDemo({ userPassword: demoPassword, referenceDate });

    // Simulate previously seeded demo event & booking with an off-hours (00:30 AM IST) timestamp.
    const demoEvent = await Event.findOne({ eventCode: 'DEMO-CON-01' });
    const seatsBefore = demoEvent.seatsAvailable;
    const badMidnightUtc = new Date('2026-12-15T19:00:00.000Z'); // 00:30 AM IST
    await Event.updateOne({ _id: demoEvent._id }, { $set: { dateTime: badMidnightUtc } });

    const nonDemoEvent = await Event.create({
      eventCode: 'OTHER-IST-1',
      name: 'Non-Demo Event',
      venue: 'Custom Hall, Pune',
      category: 'concert',
      dateTime: badMidnightUtc,
      ticketPrice: 999,
      seatsAvailable: 17,
    });

    await seedDemo({ userPassword: demoPassword, referenceDate });

    const refreshedDemo = await Event.findById(demoEvent._id);
    const istDate = new Date(refreshedDemo.dateTime.getTime() + 5.5 * 60 * 60 * 1000);
    expect(istDate.getUTCHours()).toBeGreaterThanOrEqual(10);
    expect(istDate.getUTCHours()).toBeLessThanOrEqual(22);
    expect(refreshedDemo.seatsAvailable).toBe(seatsBefore);

    const untouchedOther = await Event.findById(nonDemoEvent._id);
    expect(untouchedOther.dateTime.toISOString()).toBe(badMidnightUtc.toISOString());
    expect(untouchedOther.seatsAvailable).toBe(17);
  });

  it('requires SEED_USER_PASSWORD and CLI script targets only MONGODB_URI (never test DB)', async () => {
    await expect(seedDemo({ userPassword: '', referenceDate })).rejects.toThrow(/SEED_USER_PASSWORD/i);

    const scriptPath = path.resolve(__dirname, '../src/scripts/seedDemo.js');
    const scriptContent = fs.readFileSync(scriptPath, 'utf8');
    expect(scriptContent).toContain('getMongoUri');
    expect(scriptContent).not.toContain('getMongoTestUri');
    expect(scriptContent).not.toContain('MONGODB_TEST_URI');
  });
});
