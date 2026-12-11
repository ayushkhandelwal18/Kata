import { useCallback, useEffect, useMemo, useState } from 'react';
import { eventsApi } from '../api/client';
import { EmptyState, ErrorAlert, LoadingNotice, StatusBanner } from '../components/StatusStates';
import { EVENT_CATEGORIES } from '../utils/constants';
import { formatCurrency, formatStubDate, toDateTimeLocalValue } from '../utils/formatters';

const EMPTY_FORM = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'concert',
  dateTime: '',
  ticketPrice: '0',
  seatsAvailable: '50',
};

export function AdminPage() {
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [seatInputs, setSeatInputs] = useState({});
  const [tableSearch, setTableSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [selectedEventForBookings, setSelectedEventForBookings] = useState(null);
  const [eventBookingsData, setEventBookingsData] = useState(null);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState('');

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await eventsApi.listUpcoming();
      setEvents(data.events || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleField = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setStatusMessage('');

    const parsedDate = new Date(form.dateTime);
    if (!form.dateTime || Number.isNaN(parsedDate.getTime())) {
      setError('Please enter a valid date and time.');
      return;
    }

    setSubmitting(true);

    const payload = {
      eventCode: form.eventCode.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category,
      dateTime: parsedDate.toISOString(),
      ticketPrice: Number(form.ticketPrice),
      seatsAvailable: Number(form.seatsAvailable),
    };

    try {
      if (editingId) {
        const data = await eventsApi.update(editingId, payload);
        setEvents((prev) => prev.map((ev) => (ev.id === editingId ? data.event : ev)));
        setStatusMessage(`Updated event ${data.event.eventCode}.`);
      } else {
        const data = await eventsApi.create(payload);
        setEvents((prev) =>
          [...prev, data.event].sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime))
        );
        setStatusMessage(`Created event ${data.event.eventCode}.`);
      }
      resetForm();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEdit = (event) => {
    setEditingId(event.id);
    setError('');
    setStatusMessage('');
    setForm({
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: toDateTimeLocalValue(event.dateTime),
      ticketPrice: String(event.ticketPrice),
      seatsAvailable: String(event.seatsAvailable),
    });
  };

  const handleAddSeats = async (eventId) => {
    setError('');
    setStatusMessage('');
    const seats = Number(seatInputs[eventId] ?? 10);
    try {
      const data = await eventsApi.addSeats(eventId, seats);
      setEvents((prev) => prev.map((ev) => (ev.id === eventId ? data.event : ev)));
      setStatusMessage(`Added ${seats} seats to ${data.event.eventCode}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (eventId, eventCode) => {
    setError('');
    setStatusMessage('');
    try {
      await eventsApi.remove(eventId);
      setEvents((prev) => prev.filter((ev) => ev.id !== eventId));
      if (editingId === eventId) {
        resetForm();
      }
      if (selectedEventForBookings && selectedEventForBookings.id === eventId) {
        setSelectedEventForBookings(null);
        setEventBookingsData(null);
      }
      setStatusMessage(`Deleted event ${eventCode}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleViewBookings = async (event) => {
    setSelectedEventForBookings(event);
    setEventBookingsData(null);
    setBookingsError('');
    setBookingsLoading(true);
    try {
      const data = await eventsApi.getBookings(event.id);
      setEventBookingsData(data);
    } catch (err) {
      setBookingsError(err.message);
    } finally {
      setBookingsLoading(false);
    }
  };

  const filteredEvents = useMemo(() => {
    const query = tableSearch.trim().toLowerCase();
    if (!query) {
      return events;
    }
    return events.filter((event) =>
      [event.eventCode, event.name, event.venue, event.category]
        .filter(Boolean)
        .some((field) => field.toLowerCase().includes(query))
    );
  }, [events, tableSearch]);

  return (
    <div className="space-y-8">
      <header className="border-b border-stone-300 pb-4">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-saffron">
          Promoter Desk // Admin Controls
        </p>
        <h1 className="mt-1 font-display text-5xl font-extrabold uppercase tracking-tight text-ink">
          Manage Shows &amp; Inventory
        </h1>
      </header>

      <StatusBanner message={statusMessage} onDismiss={() => setStatusMessage('')} />
      <ErrorAlert message={error} />

      <section
        aria-label={editingId ? 'Edit event form' : 'Create event form'}
        className="rounded-xl border border-stone-300 bg-surface p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
          <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-ink">
            {editingId ? 'Update Event' : 'Add New Event'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-md border border-stone-300 bg-canvas px-3 py-1 font-mono text-xs font-semibold uppercase hover:border-ink"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form noValidate onSubmit={handleSubmit} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="admin-event-code"
              className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted"
            >
              Event Code
            </label>
            <input
              id="admin-event-code"
              type="text"
              required
              placeholder="e.g. CON-2026"
              value={form.eventCode}
              onChange={handleField('eventCode')}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-canvas px-3 py-2 font-mono text-sm uppercase focus:border-saffron focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-event-name"
              className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted"
            >
              Event Name
            </label>
            <input
              id="admin-event-name"
              type="text"
              required
              value={form.name}
              onChange={handleField('name')}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-canvas px-3 py-2 text-sm focus:border-saffron focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-venue"
              className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted"
            >
              Venue
            </label>
            <input
              id="admin-venue"
              type="text"
              required
              placeholder="e.g. NCPA Theatre, Mumbai"
              value={form.venue}
              onChange={handleField('venue')}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-canvas px-3 py-2 text-sm focus:border-saffron focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-category"
              className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted"
            >
              Category
            </label>
            <select
              id="admin-category"
              value={form.category}
              onChange={handleField('category')}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-canvas px-3 py-2 text-sm focus:border-saffron focus:outline-none"
            >
              {EVENT_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="admin-datetime"
              className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted"
            >
              Date &amp; Time
            </label>
            <input
              id="admin-datetime"
              type="datetime-local"
              required
              value={form.dateTime}
              onChange={handleField('dateTime')}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-canvas px-3 py-2 font-mono text-sm focus:border-saffron focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="admin-price"
                className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted"
              >
                Ticket Price (INR)
              </label>
              <input
                id="admin-price"
                type="number"
                min="0"
                step="0.01"
                required
                value={form.ticketPrice}
                onChange={handleField('ticketPrice')}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-canvas px-3 py-2 font-mono text-sm focus:border-saffron focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-seats"
                className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted"
              >
                Seats Available
              </label>
              <input
                id="admin-seats"
                type="number"
                min="0"
                step="1"
                required
                value={form.seatsAvailable}
                onChange={handleField('seatsAvailable')}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-canvas px-3 py-2 font-mono text-sm focus:border-saffron focus:outline-none"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-saffron px-6 py-2.5 font-display text-lg font-bold uppercase tracking-wider text-white hover:bg-saffron-dark disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
            >
              {submitting ? 'Saving...' : editingId ? 'Save Changes' : 'Create Event'}
            </button>
          </div>
        </form>
      </section>

      <section aria-label="Manage existing events" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-display text-3xl font-bold uppercase tracking-wide text-ink">
            Scheduled Events ({filteredEvents.length})
          </h2>

          <div className="sm:w-80">
            <label htmlFor="admin-table-search" className="sr-only">
              Search admin events
            </label>
            <input
              id="admin-table-search"
              type="search"
              placeholder="Search code, show, city, category..."
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-surface px-3.5 py-2 text-sm text-ink focus:border-saffron focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <LoadingNotice label="Loading scheduled events..." />
        ) : events.length === 0 ? (
          <EmptyState
            title="No upcoming events scheduled"
            description="Use the form above to publish a new show."
          />
        ) : filteredEvents.length === 0 ? (
          <EmptyState
            title="No matching events"
            description="Try clearing or adjusting your admin table search."
            actionLabel="Clear Search"
            onAction={() => setTableSearch('')}
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-stone-300 bg-surface">
            <table aria-label="Scheduled events" className="min-w-full divide-y divide-stone-200 text-left text-sm">
              <thead className="bg-surface-muted font-mono text-xs uppercase tracking-wider text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">Code</th>
                  <th scope="col" className="px-4 py-3">Show &amp; Category</th>
                  <th scope="col" className="px-4 py-3">Venue &amp; City</th>
                  <th scope="col" className="px-4 py-3">Date &amp; Time</th>
                  <th scope="col" className="px-4 py-3">Price</th>
                  <th scope="col" className="px-4 py-3">Seats Left</th>
                  <th scope="col" className="px-4 py-3">Sold</th>
                  <th scope="col" className="px-4 py-3">Add Seats</th>
                  <th scope="col" className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {filteredEvents.map((event) => (
                  <tr key={event.id} aria-label={event.name} className="hover:bg-canvas/70">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-ink">
                      {event.eventCode}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink">{event.name}</p>
                      <span className="mt-0.5 inline-block rounded bg-saffron-wash px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-saffron-dark">
                        {event.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{event.venue}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink-muted">
                      {formatStubDate(event.dateTime).full}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-ink">
                      {formatCurrency(event.ticketPrice)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-ink">
                      <span>{event.seatsAvailable}</span>
                      {event.seatsAvailable === 0 && (
                        <span className="ml-2 rounded bg-crimson-wash px-1.5 py-0.5 text-[10px] uppercase text-crimson">
                          Sold out
                        </span>
                      )}
                      {event.seatsAvailable >= 1 && event.seatsAvailable <= 5 && (
                        <span className="ml-2 rounded bg-saffron-wash px-1.5 py-0.5 text-[10px] uppercase text-saffron-dark">
                          Few left
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-teal">
                      {event.ticketsSold ?? 0}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <input
                          id={`add-seats-${event.id}`}
                          aria-label={`Add seats for ${event.name}`}
                          type="number"
                          min="1"
                          step="1"
                          value={seatInputs[event.id] ?? 10}
                          onChange={(e) =>
                            setSeatInputs((prev) => ({ ...prev, [event.id]: e.target.value }))
                          }
                          className="w-16 rounded border border-stone-300 bg-canvas px-2 py-1 font-mono text-xs focus:border-saffron focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddSeats(event.id)}
                          className="rounded border border-stone-300 bg-canvas px-2.5 py-1 font-mono text-xs font-semibold uppercase hover:border-ink focus-visible:outline-2 focus-visible:outline-saffron"
                        >
                          Add Seats
                        </button>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleViewBookings(event)}
                          className="rounded border border-teal/40 bg-teal-wash px-2.5 py-1 font-mono text-xs font-semibold uppercase text-teal hover:bg-teal hover:text-white focus-visible:outline-2 focus-visible:outline-saffron"
                        >
                          View Bookings
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(event)}
                          className="rounded border border-stone-300 bg-canvas px-2.5 py-1 font-mono text-xs font-semibold uppercase hover:border-ink focus-visible:outline-2 focus-visible:outline-saffron"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(event.id, event.eventCode)}
                          className="rounded border border-crimson/40 bg-crimson-wash px-2.5 py-1 font-mono text-xs font-semibold uppercase text-crimson hover:bg-crimson hover:text-white focus-visible:outline-2 focus-visible:outline-saffron"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedEventForBookings && (
        <section
          aria-label="Event bookings"
          className="space-y-4 rounded-xl border-2 border-ink bg-surface p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-4">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-saffron">
                Event Ledger // {selectedEventForBookings.eventCode}
              </p>
              <h2 className="mt-1 font-display text-3xl font-bold uppercase tracking-tight text-ink">
                Bookings for {selectedEventForBookings.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedEventForBookings(null);
                setEventBookingsData(null);
                setBookingsError('');
              }}
              className="rounded-md border border-stone-300 bg-canvas px-3 py-1 font-mono text-xs font-semibold uppercase hover:border-ink"
            >
              Close Panel
            </button>
          </div>

          {bookingsLoading ? (
            <LoadingNotice label="Loading event bookings..." />
          ) : bookingsError ? (
            <ErrorAlert
              message={bookingsError}
              onRetry={() => handleViewBookings(selectedEventForBookings)}
            />
          ) : eventBookingsData ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-stone-200 bg-canvas p-4">
                  <p className="font-mono text-xs uppercase tracking-wider text-ink-muted">
                    Total Confirmed Tickets
                  </p>
                  <p
                    data-testid="event-bookings-confirmed-tickets"
                    className="mt-1 font-mono text-3xl font-bold text-ink"
                  >
                    {eventBookingsData.totalConfirmedTickets}
                  </p>
                </div>
                <div className="rounded-lg border border-stone-200 bg-canvas p-4">
                  <p className="font-mono text-xs uppercase tracking-wider text-ink-muted">
                    Total Confirmed Revenue
                  </p>
                  <p
                    data-testid="event-bookings-revenue"
                    className="mt-1 font-mono text-3xl font-bold text-teal"
                  >
                    {formatCurrency(eventBookingsData.totalRevenue)}
                  </p>
                </div>
              </div>

              {eventBookingsData.bookings.length === 0 ? (
                <EmptyState
                  title="No bookings for this event yet"
                  description="Reservations made for this show will appear here."
                />
              ) : (
                <div className="overflow-x-auto rounded-lg border border-stone-200">
                  <table aria-label="Event bookings list" className="min-w-full divide-y divide-stone-200 text-left text-sm">
                    <thead className="bg-surface-muted font-mono text-xs uppercase tracking-wider text-ink-muted">
                      <tr>
                        <th scope="col" className="px-4 py-2.5">User</th>
                        <th scope="col" className="px-4 py-2.5">Email</th>
                        <th scope="col" className="px-4 py-2.5">Tickets</th>
                        <th scope="col" className="px-4 py-2.5">Total Price</th>
                        <th scope="col" className="px-4 py-2.5">Booked On</th>
                        <th scope="col" className="px-4 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200">
                      {eventBookingsData.bookings.map((booking) => (
                        <tr key={booking.id}>
                          <td className="px-4 py-2.5 font-semibold text-ink">
                            {booking.user ? booking.user.name : 'Unknown User'}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-xs text-ink-muted">
                            {booking.user ? booking.user.email : '—'}
                          </td>
                          <td className="px-4 py-2.5 font-mono font-semibold text-ink">
                            {booking.tickets}
                          </td>
                          <td className="px-4 py-2.5 font-mono font-semibold text-ink">
                            {formatCurrency(booking.totalPrice)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-ink-muted">
                            {formatStubDate(booking.bookedAt).full}
                          </td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                                booking.status === 'cancelled'
                                  ? 'border-stone-300 bg-surface-muted text-ink-muted line-through'
                                  : 'border-teal/30 bg-teal-wash text-teal'
                              }`}
                            >
                              {booking.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}
        </section>
      )}
    </div>
  );
}
