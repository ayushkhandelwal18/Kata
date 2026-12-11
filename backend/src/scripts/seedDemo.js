const { connectDB, disconnectDB } = require('../config/db');
const { getMongoUri, getSeedUserPassword } = require('../config/env');
const { seedDemo, DEMO_EVENTS, DEMO_USERS } = require('../services/seedDemoService');
const User = require('../models/User');
const Event = require('../models/Event');
const Booking = require('../models/Booking');

async function runSeedDemo() {
  // Always connect to the development database (MONGODB_URI), never the test database.
  await connectDB(getMongoUri());
  try {
    const userPassword = getSeedUserPassword();
    const referenceDate = new Date();
    const created = await seedDemo({ userPassword, referenceDate });

    const demoEmails = DEMO_USERS.map((u) => u.email.toLowerCase());
    const demoCodes = DEMO_EVENTS.map((e) => e.eventCode);

    const demoUsers = await User.find({ email: { $in: demoEmails } }).select('_id');
    const demoEvents = await Event.find({ eventCode: { $in: demoCodes } });

    const upcomingDemoEvents = demoEvents.filter((e) => e.dateTime > referenceDate);
    const pastDemoEvents = demoEvents.filter((e) => e.dateTime <= referenceDate);
    const soldOutUpcoming = upcomingDemoEvents.filter((e) => e.seatsAvailable === 0);
    const lowSeatUpcoming = upcomingDemoEvents.filter(
      (e) => e.seatsAvailable >= 1 && e.seatsAvailable <= 5
    );

    const demoBookings = await Booking.find({
      user: { $in: demoUsers.map((u) => u._id) },
    });
    const confirmedBookings = demoBookings.filter((b) => b.status === 'confirmed').length;
    const cancelledBookings = demoBookings.filter((b) => b.status === 'cancelled').length;

    const totalUsers = await User.countDocuments({});
    const totalEvents = await Event.countDocuments({});
    const totalBookings = await Booking.countDocuments({});

    console.log('Demo seed completed.');
    console.log(
      JSON.stringify(
        {
          createdThisRun: created,
          demoTotals: {
            users: demoUsers.length,
            events: demoEvents.length,
            upcomingEvents: upcomingDemoEvents.length,
            pastEvents: pastDemoEvents.length,
            soldOutUpcomingEvents: soldOutUpcoming.length,
            lowSeatUpcomingEvents: lowSeatUpcoming.length,
            bookings: demoBookings.length,
            confirmedBookings,
            cancelledBookings,
          },
          databaseTotals: {
            users: totalUsers,
            events: totalEvents,
            bookings: totalBookings,
          },
        },
        null,
        2
      )
    );
  } finally {
    await disconnectDB();
  }
}

if (require.main === module) {
  runSeedDemo().catch((err) => {
    console.error('Demo seed failed:', err.message);
    process.exit(1);
  });
}

module.exports = { runSeedDemo };
