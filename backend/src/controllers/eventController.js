const eventService = require('../services/eventService');

async function createEvent(req, res, next) {
  try {
    const event = await eventService.createEvent(req.body);
    res.status(201).json({ event });
  } catch (error) {
    next(error);
  }
}

async function listUpcomingEvents(req, res, next) {
  try {
    const events = await eventService.listUpcomingEvents();
    res.status(200).json({ events });
  } catch (error) {
    next(error);
  }
}

async function searchEvents(req, res, next) {
  try {
    const events = await eventService.searchEvents(req.query);
    res.status(200).json({ events });
  } catch (error) {
    next(error);
  }
}

async function getEventById(req, res, next) {
  try {
    const event = await eventService.getEventById(req.params.id);
    res.status(200).json({ event });
  } catch (error) {
    next(error);
  }
}

async function updateEvent(req, res, next) {
  try {
    const event = await eventService.updateEvent(req.params.id, req.body);
    res.status(200).json({ event });
  } catch (error) {
    next(error);
  }
}

async function deleteEvent(req, res, next) {
  try {
    const result = await eventService.deleteEvent(req.params.id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

async function addSeats(req, res, next) {
  try {
    const { seats } = req.body || {};
    const event = await eventService.addSeats(req.params.id, seats);
    res.status(200).json({ event });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createEvent,
  listUpcomingEvents,
  searchEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  addSeats,
};
