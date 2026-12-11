const express = require('express');

const eventController = require('../controllers/eventController');
const bookingController = require('../controllers/bookingController');
const { authenticate, requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate);

router.post('/', requireAdmin, eventController.createEvent);
router.get('/', eventController.listUpcomingEvents);
// Register /search before /:id so "search" is never parsed as an event ID.
router.get('/search', eventController.searchEvents);
router.get('/:id', eventController.getEventById);
router.put('/:id', requireAdmin, eventController.updateEvent);
router.delete('/:id', requireAdmin, eventController.deleteEvent);
router.post('/:id/add-seats', requireAdmin, eventController.addSeats);
router.get('/:id/bookings', requireAdmin, bookingController.getEventBookings);
router.post('/:id/book', bookingController.bookEvent);

module.exports = router;
