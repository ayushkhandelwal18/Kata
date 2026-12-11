const Event = require('../models/Event');
const Booking = require('../models/Booking');
const AppError = require('../utils/AppError');
const { runInTransaction } = require('../utils/transaction');
const {
  validateObjectId,
  requireNonEmptyString,
  parseValidDate,
  parseNonNegativeNumber,
  parseIntegerWithMin,
  escapeRegex,
} = require('../utils/validators');

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function formatEvent(event, ticketsSold) {
  const formatted = {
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
  if (typeof ticketsSold === 'number') {
    formatted.ticketsSold = ticketsSold;
  }
  return formatted;
}

async function attachTicketsSold(events) {
  if (events.length === 0) {
    return [];
  }
  const eventIds = events.map((ev) => ev._id);
  const aggregated = await Booking.aggregate([
    { $match: { event: { $in: eventIds }, status: 'confirmed' } },
    { $group: { _id: '$event', ticketsSold: { $sum: '$tickets' } } },
  ]);
  const soldMap = new Map(aggregated.map((row) => [row._id.toString(), row.ticketsSold]));
  return events.map((ev) => formatEvent(ev, soldMap.get(ev._id.toString()) || 0));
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

async function persistEvent(persistFn) {
  try {
    return await persistFn();
  } catch (error) {
    if (error && error.code === 11000) {
      throw new AppError('Event code already exists', 409);
    }
    throw error;
  }
}

function parseQueryPrice(rawValue, fieldName) {
  if (rawValue === undefined || String(rawValue).trim() === '') {
    return undefined;
  }
  const parsed = Number(rawValue);
  return parseNonNegativeNumber(parsed, fieldName);
}

function parseQueryDate(rawValue, fieldName, includeFullDay = false) {
  if (rawValue === undefined || rawValue === '') {
    return undefined;
  }
  const trimmed = String(rawValue).trim();
  const parsed = parseValidDate(trimmed, fieldName);
  if (includeFullDay && DATE_ONLY_REGEX.test(trimmed)) {
    parsed.setUTCHours(23, 59, 59, 999);
  }
  return parsed;
}

function buildSearchFilter(queryParams = {}) {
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

  return filter;
}

const EVENT_FIELD_PARSERS = {
  eventCode: (val) => requireNonEmptyString(val, 'eventCode').toUpperCase(),
  name: (val) => requireNonEmptyString(val, 'name'),
  venue: (val) => requireNonEmptyString(val, 'venue'),
  category: (val) => requireNonEmptyString(val, 'category'),
  dateTime: (val) => parseValidDate(val, 'dateTime'),
  ticketPrice: (val) => parseNonNegativeNumber(val, 'ticketPrice'),
  seatsAvailable: (val) => parseIntegerWithMin(val, 'seatsAvailable', 0),
};

async function createEvent(payload) {
  const input = payload || {};
  const data = {};
  for (const [field, parse] of Object.entries(EVENT_FIELD_PARSERS)) {
    data[field] = parse(input[field]);
  }

  await ensureUniqueEventCode(data.eventCode);
  const event = await persistEvent(() => Event.create(data));
  return formatEvent(event);
}

async function listUpcomingEvents() {
  const events = await Event.find({ dateTime: { $gt: new Date() } }).sort({ dateTime: 1 });
  return attachTicketsSold(events);
}

async function searchEvents(queryParams = {}) {
  const filter = buildSearchFilter(queryParams);
  const events = await Event.find(filter).sort({ dateTime: 1 });
  return attachTicketsSold(events);
}

async function getEventById(id) {
  validateObjectId(id, 'event ID');
  const event = await Event.findById(id);
  if (!event) {
    throw new AppError('Event not found', 404);
  }
  const [withSold] = await attachTicketsSold([event]);
  return withSold;
}

async function updateEvent(id, payload) {
  validateObjectId(id, 'event ID');
  const event = await Event.findById(id);
  if (!event) {
    throw new AppError('Event not found', 404);
  }

  const updates = payload || {};
  for (const [field, parse] of Object.entries(EVENT_FIELD_PARSERS)) {
    if (updates[field] !== undefined) {
      event[field] = parse(updates[field]);
    }
  }

  if (updates.eventCode !== undefined) {
    await ensureUniqueEventCode(event.eventCode, id);
  }

  await persistEvent(() => event.save());
  return formatEvent(event);
}

async function deleteEvent(id) {
  validateObjectId(id, 'event ID');
  await runInTransaction(async (session) => {
    const event = await Event.findById(id).session(session);
    if (!event) {
      throw new AppError('Event not found', 404);
    }

    if (event.dateTime > new Date()) {
      const hasConfirmedBookings = await Booking.exists({
        event: id,
        status: 'confirmed',
      }).session(session);

      if (hasConfirmedBookings) {
        throw new AppError('Cannot delete an event with confirmed upcoming bookings', 409);
      }
    }

    await Event.deleteOne({ _id: id }).session(session);
  });
  return { message: 'Event deleted successfully' };
}

async function addSeats(id, seats) {
  validateObjectId(id, 'event ID');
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
  createEvent,
  listUpcomingEvents,
  searchEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  addSeats,
};
