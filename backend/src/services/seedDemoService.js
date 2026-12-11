const bcrypt = require('bcrypt');

const User = require('../models/User');
const Event = require('../models/Event');
const Booking = require('../models/Booking');
const AppError = require('../utils/AppError');
const { SALT_ROUNDS, MIN_PASSWORD_LENGTH, normalizeEmail } = require('./authService');

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

const DEMO_USERS = [
  { name: 'Aarav Mehta', email: 'aarav.mehta@example.com' },
  { name: 'Priya Nair', email: 'priya.nair@example.com' },
  { name: 'Rohan Kulkarni', email: 'rohan.kulkarni@example.com' },
  { name: 'Ananya Iyer', email: 'ananya.iyer@example.com' },
];

// 36 events across 7 categories: 28 upcoming (offsetDays > 0) and 8 past (offsetDays < 0).
const DEMO_EVENTS = [
  // Movies (5: 4 upcoming, 1 past)
  {
    eventCode: 'DEMO-MOV-01',
    name: 'Monsoon Express (70mm Premiere)',
    venue: 'Regal Cinema Heritage Screen, Mumbai',
    category: 'movies',
    offsetDays: 3,
    hour: 19,
    ticketPrice: 380,
    initialSeats: 7, // 3 booked -> 4 remaining
  },
  {
    eventCode: 'DEMO-MOV-02',
    name: 'The Cartographer of Chandni Chowk',
    venue: 'Delite Cinema, New Delhi',
    category: 'movies',
    offsetDays: 7,
    hour: 20,
    ticketPrice: 320,
    initialSeats: 140,
  },
  {
    eventCode: 'DEMO-MOV-03',
    name: 'Neon Rickshaw: Director Cut',
    venue: 'Rex Heritage Multiplex, Bengaluru',
    category: 'movies',
    offsetDays: 14,
    hour: 18,
    ticketPrice: 350,
    initialSeats: 110,
  },
  {
    eventCode: 'DEMO-MOV-04',
    name: 'Last Train to Malabar',
    venue: 'Sathyam Cinemas Main Screen, Chennai',
    category: 'movies',
    offsetDays: 22,
    hour: 21,
    ticketPrice: 290,
    initialSeats: 160,
  },
  {
    eventCode: 'DEMO-MOV-05',
    name: 'Letters from Shimla (Archive Screening)',
    venue: 'Nandan Screen 1, Kolkata',
    category: 'movies',
    offsetDays: -10,
    hour: 18,
    ticketPrice: 250,
    initialSeats: 95,
  },

  // Concerts (6: 5 upcoming, 1 past)
  {
    eventCode: 'DEMO-CON-01',
    name: 'Nikhil Varma & The Deccan Collective',
    venue: 'NCPA Jamshed Bhabha Theatre, Mumbai',
    category: 'concert',
    offsetDays: 4,
    hour: 20,
    ticketPrice: 1850,
    initialSeats: 6, // 3 + 3 booked -> 0 remaining (sold out)
  },
  {
    eventCode: 'DEMO-CON-02',
    name: 'Aarav Sen: Midnight Raga Tour',
    venue: 'Chowdiah Memorial Hall, Bengaluru',
    category: 'concert',
    offsetDays: 9,
    hour: 19,
    ticketPrice: 1499,
    initialSeats: 220,
  },
  {
    eventCode: 'DEMO-CON-03',
    name: 'Tanya Kaul Live in Symphony',
    venue: 'Siri Fort Auditorium, New Delhi',
    category: 'concert',
    offsetDays: 16,
    hour: 20,
    ticketPrice: 2200,
    initialSeats: 300,
  },
  {
    eventCode: 'DEMO-CON-04',
    name: 'Saffron Static: Electric Folk Set',
    venue: 'Shilpakala Vedika, Hyderabad',
    category: 'concert',
    offsetDays: 25,
    hour: 19,
    ticketPrice: 1250,
    initialSeats: 180,
  },
  {
    eventCode: 'DEMO-CON-05',
    name: 'Meera & The Monsoon Quartet',
    venue: 'Music Academy Main Hall, Chennai',
    category: 'concert',
    offsetDays: 34,
    hour: 19,
    ticketPrice: 1600,
    initialSeats: 250,
  },
  {
    eventCode: 'DEMO-CON-06',
    name: 'Kabir Rao Acoustic Sessions',
    venue: 'Science City Auditorium, Kolkata',
    category: 'concert',
    offsetDays: -18,
    hour: 20,
    ticketPrice: 1400,
    initialSeats: 190,
  },

  // Comedy (5: 4 upcoming, 1 past)
  {
    eventCode: 'DEMO-COM-01',
    name: 'Rohan Kulkarni: Half-Plate Philosophy',
    venue: 'Habitat Comedy Club, Khar, Mumbai',
    category: 'comedy',
    offsetDays: 2,
    hour: 21,
    ticketPrice: 799,
    initialSeats: 4, // 2 + 2 booked -> 0 remaining (sold out)
  },
  {
    eventCode: 'DEMO-COM-02',
    name: 'Neha Chhabra: Traffic & Chai',
    venue: 'Canvas Laugh Club, Gurugram',
    category: 'comedy',
    offsetDays: 8,
    hour: 20,
    ticketPrice: 699,
    initialSeats: 85,
  },
  {
    eventCode: 'DEMO-COM-03',
    name: 'Vikramjit Gill: Unsolicited Advice',
    venue: 'Atta Galatta, Indiranagar, Bengaluru',
    category: 'comedy',
    offsetDays: 18,
    hour: 20,
    ticketPrice: 599,
    initialSeats: 65,
  },
  {
    eventCode: 'DEMO-COM-04',
    name: 'Ananya Deshmukh: Late Night Crowdwork',
    venue: 'Lamakaan Open Stage, Hyderabad',
    category: 'comedy',
    offsetDays: 27,
    hour: 21,
    ticketPrice: 499,
    initialSeats: 70,
  },
  {
    eventCode: 'DEMO-COM-05',
    name: 'Samarth & Friends: Five-Mic Standup',
    venue: 'Habitat Comedy Club, Khar, Mumbai',
    category: 'comedy',
    offsetDays: -6,
    hour: 21,
    ticketPrice: 649,
    initialSeats: 90,
  },

  // Theatre (5: 4 upcoming, 1 past)
  {
    eventCode: 'DEMO-THE-01',
    name: 'The Clockmaker of Old Pune',
    venue: 'Bal Gandharva Rangmandir, Pune',
    category: 'theatre',
    offsetDays: 5,
    hour: 19,
    ticketPrice: 550,
    initialSeats: 5, // 2 booked -> 3 remaining
  },
  {
    eventCode: 'DEMO-THE-02',
    name: 'Shadows on the Hooghly',
    venue: 'Academy of Fine Arts, Kolkata',
    category: 'theatre',
    offsetDays: 12,
    hour: 18,
    ticketPrice: 450,
    initialSeats: 120,
  },
  {
    eventCode: 'DEMO-THE-03',
    name: 'Three Nights in Fort Kochi',
    venue: 'Prithvi Theatre, Mumbai',
    category: 'theatre',
    offsetDays: 20,
    hour: 20,
    ticketPrice: 600,
    initialSeats: 110,
  },
  {
    eventCode: 'DEMO-THE-04',
    name: 'The Post Office at Lalbagh',
    venue: 'Ranga Shankara, Bengaluru',
    category: 'theatre',
    offsetDays: 31,
    hour: 19,
    ticketPrice: 400,
    initialSeats: 140,
  },
  {
    eventCode: 'DEMO-THE-05',
    name: 'Paper Boats on the Yamuna',
    venue: 'Kamani Auditorium, New Delhi',
    category: 'theatre',
    offsetDays: -24,
    hour: 19,
    ticketPrice: 500,
    initialSeats: 160,
  },

  // Sports (5: 4 upcoming, 1 past)
  {
    eventCode: 'DEMO-SPO-01',
    name: 'Deccan Challengers vs Coastal XI',
    venue: 'M. Chinnaswamy Stadium, Bengaluru',
    category: 'sports',
    offsetDays: 6,
    hour: 19,
    ticketPrice: 1500,
    initialSeats: 6, // 4 booked -> 2 remaining
  },
  {
    eventCode: 'DEMO-SPO-02',
    name: 'All-India Pro Badminton Open',
    venue: 'Gachibowli Indoor Stadium, Hyderabad',
    category: 'sports',
    offsetDays: 15,
    hour: 17,
    ticketPrice: 850,
    initialSeats: 320,
  },
  {
    eventCode: 'DEMO-SPO-03',
    name: 'Western Premier Kabaddi Final',
    venue: 'Wankhede Stadium, Mumbai',
    category: 'sports',
    offsetDays: 24,
    hour: 20,
    ticketPrice: 950,
    initialSeats: 450,
  },
  {
    eventCode: 'DEMO-SPO-04',
    name: 'Southern Derby Football Cup',
    venue: 'M. A. Chidambaram Stadium, Chennai',
    category: 'sports',
    offsetDays: 40,
    hour: 19,
    ticketPrice: 700,
    initialSeats: 380,
  },
  {
    eventCode: 'DEMO-SPO-05',
    name: 'National Track Cycling Sprint',
    venue: 'Jawaharlal Nehru Stadium, New Delhi',
    category: 'sports',
    offsetDays: -30,
    hour: 16,
    ticketPrice: 600,
    initialSeats: 280,
  },

  // Conferences (5: 4 upcoming, 1 past)
  {
    eventCode: 'DEMO-CNF-01',
    name: 'India Distributed Systems Summit',
    venue: 'Bangalore International Exhibition Centre, Bengaluru',
    category: 'conference',
    offsetDays: 11,
    hour: 9,
    ticketPrice: 3500,
    initialSeats: 260,
  },
  {
    eventCode: 'DEMO-CNF-02',
    name: 'Bharat FinTech & Payments Forum',
    venue: 'Jio World Convention Centre, Mumbai',
    category: 'conference',
    offsetDays: 21,
    hour: 10,
    ticketPrice: 4200,
    initialSeats: 340,
  },
  {
    eventCode: 'DEMO-CNF-03',
    name: 'South Asia Design Craft Conclave',
    venue: 'Bharat Mandapam, Pragati Maidan, New Delhi',
    category: 'conference',
    offsetDays: 36,
    hour: 10,
    ticketPrice: 2499,
    initialSeats: 210,
  },
  {
    eventCode: 'DEMO-CNF-04',
    name: 'Civic Tech & Open Data India',
    venue: 'HICC Novotel Convention Centre, Hyderabad',
    category: 'conference',
    offsetDays: 48,
    hour: 9,
    ticketPrice: 1999,
    initialSeats: 190,
  },
  {
    eventCode: 'DEMO-CNF-05',
    name: 'Cloud Native Western Conclave',
    venue: 'Narendra Modi Stadium Convention Wing, Ahmedabad',
    category: 'conference',
    offsetDays: -14,
    hour: 9,
    ticketPrice: 2999,
    initialSeats: 200,
  },

  // Workshops (5: 3 upcoming, 2 past)
  {
    eventCode: 'DEMO-WRK-01',
    name: 'Hand-Pulled Letterpress Poster Lab',
    venue: 'Jawahar Kala Kendra, Jaipur',
    category: 'workshop',
    offsetDays: 10,
    hour: 11,
    ticketPrice: 1200,
    initialSeats: 7, // 2 booked -> 5 remaining
  },
  {
    eventCode: 'DEMO-WRK-02',
    name: 'Analog Filter Coffee Roasting Studio',
    venue: 'Atta Galatta, Indiranagar, Bengaluru',
    category: 'workshop',
    offsetDays: 19,
    hour: 10,
    ticketPrice: 950,
    initialSeats: 25,
  },
  {
    eventCode: 'DEMO-WRK-03',
    name: 'Terracotta Wheel & Glaze Intensive',
    venue: 'Durbar Hall Art Centre, Kochi',
    category: 'workshop',
    offsetDays: 29,
    hour: 14,
    ticketPrice: 1450,
    initialSeats: 20,
  },
  {
    eventCode: 'DEMO-WRK-04',
    name: 'Modular Synth Patching Workshop',
    venue: 'Kalakshetra Auditorium Studio, Chennai',
    category: 'workshop',
    offsetDays: -4,
    hour: 15,
    ticketPrice: 1650,
    initialSeats: 30,
  },
  {
    eventCode: 'DEMO-WRK-05',
    name: 'Street Documentary Photography Walk',
    venue: 'Eden Gardens Promenade, Kolkata',
    category: 'workshop',
    offsetDays: -38,
    hour: 7,
    ticketPrice: 750,
    initialSeats: 24,
  },
];

// 5 bookings per user = 20 bookings across all categories, upcoming/past, and confirmed/cancelled.
const DEMO_BOOKINGS = [
  // Aarav Mehta (5 bookings)
  { userEmail: 'aarav.mehta@example.com', eventCode: 'DEMO-CON-01', tickets: 3, status: 'confirmed' },
  { userEmail: 'aarav.mehta@example.com', eventCode: 'DEMO-MOV-01', tickets: 3, status: 'confirmed' },
  { userEmail: 'aarav.mehta@example.com', eventCode: 'DEMO-CNF-01', tickets: 1, status: 'cancelled' },
  { userEmail: 'aarav.mehta@example.com', eventCode: 'DEMO-SPO-05', tickets: 2, status: 'confirmed' },
  { userEmail: 'aarav.mehta@example.com', eventCode: 'DEMO-WRK-04', tickets: 1, status: 'confirmed' },

  // Priya Nair (5 bookings)
  { userEmail: 'priya.nair@example.com', eventCode: 'DEMO-CON-01', tickets: 3, status: 'confirmed' },
  { userEmail: 'priya.nair@example.com', eventCode: 'DEMO-THE-01', tickets: 2, status: 'confirmed' },
  { userEmail: 'priya.nair@example.com', eventCode: 'DEMO-COM-02', tickets: 2, status: 'cancelled' },
  { userEmail: 'priya.nair@example.com', eventCode: 'DEMO-MOV-05', tickets: 2, status: 'confirmed' },
  { userEmail: 'priya.nair@example.com', eventCode: 'DEMO-CNF-05', tickets: 1, status: 'confirmed' },

  // Rohan Kulkarni (5 bookings)
  { userEmail: 'rohan.kulkarni@example.com', eventCode: 'DEMO-COM-01', tickets: 2, status: 'confirmed' },
  { userEmail: 'rohan.kulkarni@example.com', eventCode: 'DEMO-SPO-01', tickets: 4, status: 'confirmed' },
  { userEmail: 'rohan.kulkarni@example.com', eventCode: 'DEMO-WRK-02', tickets: 1, status: 'cancelled' },
  { userEmail: 'rohan.kulkarni@example.com', eventCode: 'DEMO-CON-06', tickets: 2, status: 'confirmed' },
  { userEmail: 'rohan.kulkarni@example.com', eventCode: 'DEMO-THE-05', tickets: 2, status: 'cancelled' },

  // Ananya Iyer (5 bookings)
  { userEmail: 'ananya.iyer@example.com', eventCode: 'DEMO-COM-01', tickets: 2, status: 'confirmed' },
  { userEmail: 'ananya.iyer@example.com', eventCode: 'DEMO-WRK-01', tickets: 2, status: 'confirmed' },
  { userEmail: 'ananya.iyer@example.com', eventCode: 'DEMO-CNF-02', tickets: 1, status: 'confirmed' },
  { userEmail: 'ananya.iyer@example.com', eventCode: 'DEMO-COM-05', tickets: 3, status: 'confirmed' },
  { userEmail: 'ananya.iyer@example.com', eventCode: 'DEMO-WRK-05', tickets: 1, status: 'cancelled' },
];

function computeEventDate(referenceDate, offsetDays, hour) {
  const date = new Date(referenceDate.getTime() + offsetDays * DAY_MS);
  date.setUTCHours(hour, 0, 0, 0);
  return date;
}

function computeBookingTimestamps(eventDateTime, referenceDate, status) {
  const twoDaysBeforeEvent = new Date(eventDateTime.getTime() - 2 * DAY_MS);
  const candidate =
    twoDaysBeforeEvent <= referenceDate
      ? twoDaysBeforeEvent
      : new Date(referenceDate.getTime() - DAY_MS);
  const bookedAt =
    candidate < eventDateTime ? candidate : new Date(eventDateTime.getTime() - 6 * HOUR_MS);

  const cancelledAt =
    status === 'cancelled'
      ? new Date(Math.min(bookedAt.getTime() + 4 * HOUR_MS, eventDateTime.getTime() - HOUR_MS))
      : null;

  return { bookedAt, cancelledAt };
}

async function ensureDemoUsers(userPassword) {
  const demoEmails = DEMO_USERS.map((u) => normalizeEmail(u.email));
  const existingUsers = await User.find({ email: { $in: demoEmails } });
  const userByEmail = new Map(existingUsers.map((u) => [u.email, u]));

  const missingUsers = DEMO_USERS.filter((u) => !userByEmail.has(normalizeEmail(u.email)));
  let usersCreated = 0;

  if (missingUsers.length > 0) {
    const passwordHash = await bcrypt.hash(userPassword, SALT_ROUNDS);
    const createdUsers = await User.insertMany(
      missingUsers.map((u) => ({
        name: u.name,
        email: normalizeEmail(u.email),
        passwordHash,
        role: 'user',
      }))
    );
    usersCreated = createdUsers.length;
    createdUsers.forEach((u) => userByEmail.set(u.email, u));
  }

  return { userByEmail, usersCreated };
}

async function ensureDemoEvents(referenceDate) {
  const demoCodes = DEMO_EVENTS.map((e) => e.eventCode);
  const existingEvents = await Event.find({ eventCode: { $in: demoCodes } });
  const eventByCode = new Map(existingEvents.map((e) => [e.eventCode, e]));

  const missingEvents = DEMO_EVENTS.filter((e) => !eventByCode.has(e.eventCode));
  let eventsCreated = 0;

  if (missingEvents.length > 0) {
    const createdEvents = await Event.insertMany(
      missingEvents.map((e) => ({
        eventCode: e.eventCode,
        name: e.name,
        venue: e.venue,
        category: e.category,
        dateTime: computeEventDate(referenceDate, e.offsetDays, e.hour),
        ticketPrice: e.ticketPrice,
        seatsAvailable: e.initialSeats,
      }))
    );
    eventsCreated = createdEvents.length;
    createdEvents.forEach((e) => eventByCode.set(e.eventCode, e));
  }

  return { eventByCode, eventsCreated };
}

async function ensureDemoBookings(userByEmail, eventByCode, referenceDate) {
  const userIds = Array.from(userByEmail.values()).map((u) => u._id);
  const eventIds = Array.from(eventByCode.values()).map((e) => e._id);

  const existingBookings = await Booking.find({
    user: { $in: userIds },
    event: { $in: eventIds },
  }).select('user event');

  const existingPairs = new Set(
    existingBookings.map((b) => `${b.user.toString()}:${b.event.toString()}`)
  );

  const bookingsToInsert = [];
  const seatDecrements = new Map();

  for (const bookingDef of DEMO_BOOKINGS) {
    const user = userByEmail.get(normalizeEmail(bookingDef.userEmail));
    const event = eventByCode.get(bookingDef.eventCode);
    const pairKey = `${user._id.toString()}:${event._id.toString()}`;

    if (existingPairs.has(pairKey)) {
      continue;
    }

    const { bookedAt, cancelledAt } = computeBookingTimestamps(
      event.dateTime,
      referenceDate,
      bookingDef.status
    );

    bookingsToInsert.push({
      user: user._id,
      event: event._id,
      tickets: bookingDef.tickets,
      totalPrice: Number((event.ticketPrice * bookingDef.tickets).toFixed(2)),
      bookedAt,
      status: bookingDef.status,
      cancelledAt,
    });

    if (bookingDef.status === 'confirmed') {
      const eventIdStr = event._id.toString();
      seatDecrements.set(eventIdStr, (seatDecrements.get(eventIdStr) || 0) + bookingDef.tickets);
    }
  }

  if (bookingsToInsert.length === 0) {
    return 0;
  }

  if (seatDecrements.size > 0) {
    const bulkOps = Array.from(seatDecrements.entries()).map(([eventId, decrement]) => ({
      updateOne: {
        filter: { _id: eventId, seatsAvailable: { $gte: decrement } },
        update: { $inc: { seatsAvailable: -decrement } },
      },
    }));
    const bulkResult = await Event.bulkWrite(bulkOps);
    if (bulkResult.matchedCount !== seatDecrements.size) {
      throw new AppError('Insufficient seats while seeding demo bookings', 400);
    }
  }

  const inserted = await Booking.insertMany(bookingsToInsert);
  return inserted.length;
}

async function seedDemo({ userPassword, referenceDate = new Date() }) {
  if (typeof userPassword !== 'string' || userPassword.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(
      `SEED_USER_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters`,
      400
    );
  }

  const { userByEmail, usersCreated } = await ensureDemoUsers(userPassword);
  const { eventByCode, eventsCreated } = await ensureDemoEvents(referenceDate);
  const bookingsCreated = await ensureDemoBookings(userByEmail, eventByCode, referenceDate);

  return {
    usersCreated,
    eventsCreated,
    bookingsCreated,
  };
}

module.exports = {
  seedDemo,
  DEMO_USERS,
  DEMO_EVENTS,
  DEMO_BOOKINGS,
};
