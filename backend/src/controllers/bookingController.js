const bookingService = require('../services/bookingService');

async function bookEvent(req, res, next) {
  try {
    const { tickets } = req.body || {};
    const booking = await bookingService.bookTickets({
      userId: req.user.id,
      eventId: req.params.id,
      tickets,
    });
    res.status(201).json({ booking });
  } catch (error) {
    next(error);
  }
}

async function getMyBookings(req, res, next) {
  try {
    const bookings = await bookingService.getMyBookings(req.user.id);
    res.status(200).json({ bookings });
  } catch (error) {
    next(error);
  }
}

async function cancelBooking(req, res, next) {
  try {
    const booking = await bookingService.cancelBooking({
      userId: req.user.id,
      bookingId: req.params.id,
    });
    res.status(200).json({ booking });
  } catch (error) {
    next(error);
  }
}

async function getEventBookings(req, res, next) {
  try {
    const result = await bookingService.getEventBookings(req.params.id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  bookEvent,
  getMyBookings,
  cancelBooking,
  getEventBookings,
};
