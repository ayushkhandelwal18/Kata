import { useCallback, useEffect, useState } from 'react';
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
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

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
      setStatusMessage(`Deleted event ${eventCode}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-8">
      <header className="border-b-2 border-ink pb-4">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-vermilion">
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
        className="border-2 border-ink bg-paper-light p-6 poster-rule"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink pb-3">
          <h2 className="font-display text-3xl font-bold uppercase tracking-wide text-ink">
            {editingId ? 'Update Event' : 'Add New Event'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="border border-ink bg-paper px-3 py-1 font-mono text-xs font-semibold uppercase hover:bg-ink hover:text-paper"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form noValidate onSubmit={handleSubmit} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="admin-event-code"
              className="block font-mono text-xs font-semibold uppercase tracking-wider"
            >
              Event Code
            </label>
            <input
              id="admin-event-code"
              type="text"
              required
              placeholder="e.g. ROCK-2026"
              value={form.eventCode}
              onChange={handleField('eventCode')}
              className="mt-1 w-full border-2 border-ink bg-paper px-3 py-2 font-mono text-sm uppercase focus:border-vermilion focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-event-name"
              className="block font-mono text-xs font-semibold uppercase tracking-wider"
            >
              Event Name
            </label>
            <input
              id="admin-event-name"
              type="text"
              required
              value={form.name}
              onChange={handleField('name')}
              className="mt-1 w-full border-2 border-ink bg-paper px-3 py-2 text-sm focus:border-vermilion focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-venue"
              className="block font-mono text-xs font-semibold uppercase tracking-wider"
            >
              Venue
            </label>
            <input
              id="admin-venue"
              type="text"
              required
              value={form.venue}
              onChange={handleField('venue')}
              className="mt-1 w-full border-2 border-ink bg-paper px-3 py-2 text-sm focus:border-vermilion focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-category"
              className="block font-mono text-xs font-semibold uppercase tracking-wider"
            >
              Category
            </label>
            <select
              id="admin-category"
              value={form.category}
              onChange={handleField('category')}
              className="mt-1 w-full border-2 border-ink bg-paper px-3 py-2 text-sm focus:border-vermilion focus:outline-none"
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
              className="block font-mono text-xs font-semibold uppercase tracking-wider"
            >
              Date &amp; Time
            </label>
            <input
              id="admin-datetime"
              type="datetime-local"
              required
              value={form.dateTime}
              onChange={handleField('dateTime')}
              className="mt-1 w-full border-2 border-ink bg-paper px-3 py-2 font-mono text-sm focus:border-vermilion focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="admin-price"
                className="block font-mono text-xs font-semibold uppercase tracking-wider"
              >
                Ticket Price
              </label>
              <input
                id="admin-price"
                type="number"
                min="0"
                step="0.01"
                required
                value={form.ticketPrice}
                onChange={handleField('ticketPrice')}
                className="mt-1 w-full border-2 border-ink bg-paper px-3 py-2 font-mono text-sm focus:border-vermilion focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-seats"
                className="block font-mono text-xs font-semibold uppercase tracking-wider"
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
                className="mt-1 w-full border-2 border-ink bg-paper px-3 py-2 font-mono text-sm focus:border-vermilion focus:outline-none"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="border-2 border-ink bg-vermilion px-6 py-2.5 font-display text-lg font-bold uppercase tracking-wider text-paper hover:bg-vermilion-dark disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion"
            >
              {submitting ? 'Saving...' : editingId ? 'Save Changes' : 'Create Event'}
            </button>
          </div>
        </form>
      </section>

      <section aria-label="Manage existing events" className="space-y-4">
        <h2 className="font-display text-3xl font-bold uppercase tracking-wide text-ink">
          Scheduled Events
        </h2>

        {loading ? (
          <LoadingNotice label="Loading scheduled events..." />
        ) : events.length === 0 ? (
          <EmptyState
            title="No upcoming events scheduled"
            description="Use the form above to publish a new show."
          />
        ) : (
          <div className="space-y-4">
            {events.map((event) => (
              <article
                key={event.id}
                aria-label={event.name}
                className="ticket-stub poster-rule flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="border border-ink bg-paper px-2 py-0.5 font-mono text-xs font-semibold uppercase">
                      {event.eventCode}
                    </span>
                    <span className="font-mono text-xs uppercase text-vermilion">
                      {event.category}
                    </span>
                    <span className="font-mono text-xs font-semibold uppercase text-ink-muted">
                      {event.seatsAvailable} seats
                    </span>
                  </div>
                  <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight">
                    {event.name}
                  </h3>
                  <p className="text-sm text-ink-muted">
                    {event.venue} &mdash; {formatStubDate(event.dateTime).full} &mdash;{' '}
                    <span className="font-mono font-semibold text-ink">
                      {formatCurrency(event.ticketPrice)}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-end gap-2 border-t-2 border-dashed border-ink pt-3 lg:border-t-0 lg:pt-0">
                  <div>
                    <label
                      htmlFor={`add-seats-${event.id}`}
                      className="block font-mono text-[11px] font-semibold uppercase tracking-wider"
                    >
                      Add Seats
                    </label>
                    <input
                      id={`add-seats-${event.id}`}
                      type="number"
                      min="1"
                      step="1"
                      value={seatInputs[event.id] ?? 10}
                      onChange={(e) =>
                        setSeatInputs((prev) => ({ ...prev, [event.id]: e.target.value }))
                      }
                      className="mt-1 w-20 border-2 border-ink bg-paper px-2 py-1 font-mono text-sm focus:border-vermilion focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddSeats(event.id)}
                    className="border-2 border-ink bg-paper px-3 py-1.5 font-display text-sm font-bold uppercase tracking-wider hover:bg-paper-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion"
                  >
                    Add Seats
                  </button>

                  <button
                    type="button"
                    onClick={() => handleStartEdit(event)}
                    className="border-2 border-ink bg-paper px-3 py-1.5 font-display text-sm font-bold uppercase tracking-wider hover:bg-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion"
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(event.id, event.eventCode)}
                    className="border-2 border-vermilion bg-vermilion-wash px-3 py-1.5 font-display text-sm font-bold uppercase tracking-wider text-vermilion hover:bg-vermilion hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion"
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
