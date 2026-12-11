const Booking = require('../models/Booking');
const Event = require('../models/Event');
const AppError = require('../utils/AppError');
const { formatEvent } = require('./eventService');
const { validateObjectId, parseIntegerWithMin } = require('../utils/validators');
const { runInTransaction } = require('../utils/transaction');

function formatBooking(booking, populatedEvent = null) {
  const eventSource = populatedEvent || booking.event;
  let formattedEvent = null;

  if (eventSource && eventSource._id) {
    formattedEvent = formatEvent(eventSource);
  } else if (eventSource) {
    formattedEvent = eventSource.toString();
  }

  return {
    id: booking._id.toString(),
    user: booking.user.toString(),
    event: formattedEvent,
    tickets: booking.tickets,
    totalPrice: booking.totalPrice,
    bookedAt: booking.bookedAt,
    status: booking.status,
    cancelledAt: booking.cancelledAt,
  };
}

async function bookTickets({ userId, eventId, tickets }) {
  validateObjectId(eventId, 'event ID');
  const ticketCount = parseIntegerWithMin(tickets, 'tickets', 1);

  return runInTransaction(async (session) => {
    const now = new Date();
    const updatedEvent = await Event.findOneAndUpdate(
      {
        _id: eventId,
        dateTime: { $gt: now },
        seatsAvailable: { $gte: ticketCount },
      },
      {
        $inc: { seatsAvailable: -ticketCount },
      },
      { new: true, session }
    );

    if (!updatedEvent) {
      const existingEvent = await Event.findById(eventId).session(session);
      if (!existingEvent) {
        throw new AppError('Event not found', 404);
      }
      if (existingEvent.dateTime <= now) {
        throw new AppError('Cannot book a past or already started event', 400);
      }
      throw new AppError('Not enough seats available', 400);
    }

    const totalPrice = Number((updatedEvent.ticketPrice * ticketCount).toFixed(2));
    const [booking] = await Booking.create(
      [
        {
          user: userId,
          event: updatedEvent._id,
          tickets: ticketCount,
          totalPrice,
          bookedAt: new Date(),
          status: 'confirmed',
        },
      ],
      { session }
    );

    return formatBooking(booking, updatedEvent);
  });
}

async function getMyBookings(userId) {
  const bookings = await Booking.find({ user: userId })
    .populate('event')
    .sort({ bookedAt: -1, createdAt: -1 });

  return bookings.map((booking) => formatBooking(booking));
}

async function cancelBooking({ userId, bookingId }) {
  validateObjectId(bookingId, 'booking ID');

  return runInTransaction(async (session) => {
    const existing = await Booking.findById(bookingId).session(session);
    if (!existing) {
      throw new AppError('Booking not found', 404);
    }
    if (existing.user.toString() !== userId) {
      throw new AppError('You are not authorized to cancel this booking', 403);
    }
    if (existing.status === 'cancelled') {
      throw new AppError('Booking is already cancelled', 409);
    }

    const event = await Event.findById(existing.event).session(session);
    if (event && event.dateTime <= new Date()) {
      throw new AppError('Cannot cancel booking after the event has started', 400);
    }

    const cancelled = await Booking.findOneAndUpdate(
      {
        _id: bookingId,
        user: userId,
        status: 'confirmed',
      },
      {
        $set: { status: 'cancelled', cancelledAt: new Date() },
      },
      { new: true, session }
    );

    if (!cancelled) {
      throw new AppError('Booking is already cancelled', 409);
    }

    const updatedEvent = await Event.findByIdAndUpdate(
      cancelled.event,
      { $inc: { seatsAvailable: cancelled.tickets } },
      { new: true, session }
    );

    return formatBooking(cancelled, updatedEvent);
  });
}

async function getEventBookings(eventId) {
  validateObjectId(eventId, 'event ID');

  const event = await Event.findById(eventId);
  if (!event) {
    throw new AppError('Event not found', 404);
  }

  const bookings = await Booking.find({ event: eventId })
    .populate('user', 'name email')
    .sort({ bookedAt: -1, createdAt: -1 });

  let totalConfirmedTickets = 0;
  let totalRevenue = 0;

  const formattedBookings = bookings.map((booking) => {
    if (booking.status === 'confirmed') {
      totalConfirmedTickets += booking.tickets;
      totalRevenue += booking.totalPrice;
    }

    return {
      id: booking._id.toString(),
      user: booking.user
        ? {
            id: booking.user._id.toString(),
            name: booking.user.name,
            email: booking.user.email,
          }
        : null,
      tickets: booking.tickets,
      totalPrice: booking.totalPrice,
      bookedAt: booking.bookedAt,
      status: booking.status,
      cancelledAt: booking.cancelledAt,
    };
  });

  const roundedRevenue = Number(totalRevenue.toFixed(2));

  return {
    event: formatEvent(event, totalConfirmedTickets),
    bookings: formattedBookings,
    totalConfirmedTickets,
    totalRevenue: roundedRevenue,
  };
}

module.exports = {
  bookTickets,
  getMyBookings,
  cancelBooking,
  getEventBookings,
  formatBooking,
};
