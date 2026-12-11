const express = require('express');

const eventController = require('../controllers/eventController');
const { authenticate, requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate);

router.post('/', requireAdmin, eventController.createEvent);
router.get('/', eventController.listUpcomingEvents);
router.get('/:id', eventController.getEventById);
router.put('/:id', requireAdmin, eventController.updateEvent);
router.delete('/:id', requireAdmin, eventController.deleteEvent);
router.post('/:id/add-seats', requireAdmin, eventController.addSeats);

module.exports = router;
