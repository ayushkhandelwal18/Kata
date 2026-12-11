const mongoose = require('mongoose');

const Event = require('../models/Event');
const AppError = require('../utils/AppError');

function formatEvent(event) {
  return {
    id: event._id.toString(),
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime,
    ticketPrice: event.ticketPrice,
    seatsAvailable: event.seatsAvailable,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

function validateEventId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid event ID', 400);
  }
}

function requireNonEmptyString(value, fieldName) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new AppError(`${fieldName} is required`, 400);
  }
  return value.trim();
}

function parseValidDate(value, fieldName) {
  if (value === null || value === undefined || value === '') {
    throw new AppError(`${fieldName} is required`, 400);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new AppError(`${fieldName} must be a valid date`, 400);
  }
  return date;
}

function parseNonNegativeNumber(value, fieldName) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new AppError(`${fieldName} must be a non-negative number`, 400);
  }
  return value;
}

function parseIntegerWithMin(value, fieldName, minValue) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < minValue) {
    throw new AppError(`${fieldName} must be a whole number of at least ${minValue}`, 400);
  }
  return value;
}

async function ensureUniqueEventCode(eventCode, excludeId = null) {
  const query = { eventCode };
  if (excludeId) {
    query._id = { $ne: excludeId };
  }
  const existing = await Event.findOne(query);
  if (existing) {
    throw new AppError('Event code already exists', 409);
  }
}

async function createEvent(payload) {
  const { eventCode, name, venue, category, dateTime, ticketPrice, seatsAvailable } = payload || {};

  const normalizedCode = requireNonEmptyString(eventCode, 'eventCode').toUpperCase();
  const cleanName = requireNonEmptyString(name, 'name');
  const cleanVenue = requireNonEmptyString(venue, 'venue');
  const cleanCategory = requireNonEmptyString(category, 'category');
  const parsedDate = parseValidDate(dateTime, 'dateTime');
  const parsedPrice = parseNonNegativeNumber(ticketPrice, 'ticketPrice');
  const parsedSeats = parseIntegerWithMin(seatsAvailable, 'seatsAvailable', 0);

  await ensureUniqueEventCode(normalizedCode);

  try {
    const event = await Event.create({
      eventCode: normalizedCode,
      name: cleanName,
      venue: cleanVenue,
      category: cleanCategory,
      dateTime: parsedDate,
      ticketPrice: parsedPrice,
      seatsAvailable: parsedSeats,
    });

    return formatEvent(event);
  } catch (error) {
    if (error && error.code === 11000) {
      throw new AppError('Event code already exists', 409);
    }
    throw error;
  }
}

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseQueryPrice(rawValue, fieldName) {
  if (rawValue === undefined || rawValue === '') {
    return undefined;
  }
  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new AppError(`${fieldName} must be a non-negative number`, 400);
  }
  return parsed;
}

function parseQueryDate(rawValue, fieldName, includeFullDay = false) {
  if (rawValue === undefined || rawValue === '') {
    return undefined;
  }
  const trimmed = String(rawValue).trim();
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError(`${fieldName} must be a valid date`, 400);
  }
  if (includeFullDay && DATE_ONLY_REGEX.test(trimmed)) {
    parsed.setUTCHours(23, 59, 59, 999);
  }
  return parsed;
}

async function searchEvents(queryParams = {}) {
  const { name, venue, category, startDate, endDate, minPrice, maxPrice } = queryParams;

  const filter = {};

  if (typeof name === 'string' && name.trim()) {
    filter.name = { $regex: escapeRegex(name.trim()), $options: 'i' };
  }
  if (typeof venue === 'string' && venue.trim()) {
    filter.venue = { $regex: escapeRegex(venue.trim()), $options: 'i' };
  }
  if (typeof category === 'string' && category.trim()) {
    filter.category = { $regex: `^${escapeRegex(category.trim())}$`, $options: 'i' };
  }

  const parsedStart = parseQueryDate(startDate, 'startDate', false);
  const parsedEnd = parseQueryDate(endDate, 'endDate', true);
  if (parsedStart && parsedEnd && parsedStart > parsedEnd) {
    throw new AppError('startDate cannot be after endDate', 400);
  }

  // Never return past events even if the requested startDate lies in the past.
  const now = new Date();
  const dateFilter = parsedStart && parsedStart > now ? { $gte: parsedStart } : { $gt: now };
  if (parsedEnd) {
    dateFilter.$lte = parsedEnd;
  }
  filter.dateTime = dateFilter;

  const parsedMinPrice = parseQueryPrice(minPrice, 'minPrice');
  const parsedMaxPrice = parseQueryPrice(maxPrice, 'maxPrice');
  if (parsedMinPrice !== undefined && parsedMaxPrice !== undefined && parsedMinPrice > parsedMaxPrice) {
    throw new AppError('minPrice cannot exceed maxPrice', 400);
  }
  if (parsedMinPrice !== undefined || parsedMaxPrice !== undefined) {
    filter.ticketPrice = {};
    if (parsedMinPrice !== undefined) {
      filter.ticketPrice.$gte = parsedMinPrice;
    }
    if (parsedMaxPrice !== undefined) {
      filter.ticketPrice.$lte = parsedMaxPrice;
    }
  }

  const events = await Event.find(filter).sort({ dateTime: 1 });
  return events.map(formatEvent);
}

async function listUpcomingEvents() {
  const events = await Event.find({ dateTime: { $gt: new Date() } }).sort({ dateTime: 1 });
  return events.map(formatEvent);
}

async function getEventById(id) {
  validateEventId(id);
  const event = await Event.findById(id);
  if (!event) {
    throw new AppError('Event not found', 404);
  }
  return formatEvent(event);
}

async function updateEvent(id, payload) {
  validateEventId(id);
  const event = await Event.findById(id);
  if (!event) {
    throw new AppError('Event not found', 404);
  }

  const updates = payload || {};

  if (updates.eventCode !== undefined) {
    const normalizedCode = requireNonEmptyString(updates.eventCode, 'eventCode').toUpperCase();
    await ensureUniqueEventCode(normalizedCode, id);
    event.eventCode = normalizedCode;
  }
  if (updates.name !== undefined) {
    event.name = requireNonEmptyString(updates.name, 'name');
  }
  if (updates.venue !== undefined) {
    event.venue = requireNonEmptyString(updates.venue, 'venue');
  }
  if (updates.category !== undefined) {
    event.category = requireNonEmptyString(updates.category, 'category');
  }
  if (updates.dateTime !== undefined) {
    event.dateTime = parseValidDate(updates.dateTime, 'dateTime');
  }
  if (updates.ticketPrice !== undefined) {
    event.ticketPrice = parseNonNegativeNumber(updates.ticketPrice, 'ticketPrice');
  }
  if (updates.seatsAvailable !== undefined) {
    event.seatsAvailable = parseIntegerWithMin(updates.seatsAvailable, 'seatsAvailable', 0);
  }

  try {
    await event.save();
    return formatEvent(event);
  } catch (error) {
    if (error && error.code === 11000) {
      throw new AppError('Event code already exists', 409);
    }
    throw error;
  }
}

async function deleteEvent(id) {
  validateEventId(id);
  const deleted = await Event.findByIdAndDelete(id);
  if (!deleted) {
    throw new AppError('Event not found', 404);
  }
  return { message: 'Event deleted successfully' };
}

async function addSeats(id, seats) {
  validateEventId(id);
  const seatsToAdd = parseIntegerWithMin(seats, 'seats', 1);

  const updated = await Event.findByIdAndUpdate(
    id,
    { $inc: { seatsAvailable: seatsToAdd } },
    { new: true }
  );

  if (!updated) {
    throw new AppError('Event not found', 404);
  }

  return formatEvent(updated);
}

module.exports = {
  formatEvent,
  validateEventId,
  createEvent,
  listUpcomingEvents,
  searchEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  addSeats,
};
