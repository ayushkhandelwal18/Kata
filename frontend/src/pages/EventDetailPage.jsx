import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { eventsApi } from '../api/client';
import { PosterArtwork } from '../components/PosterArtwork';
import { getAvailabilityStatus } from '../components/EventPosterCard';
import { ErrorAlert, LoadingNotice, StatusBanner } from '../components/StatusStates';
import { formatCurrency, formatStubDate } from '../utils/formatters';

export function EventDetailPage() {
  const { id } = useParams();
  const [event, setEvent] = useState(null);
  const [tickets, setTickets] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [validationError, setValidationError] = useState('');
  const [bookingStatus, setBookingStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadEvent = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await eventsApi.getById(id);
      setEvent(data.event);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  if (loading) {
    return <LoadingNotice label="Loading show details..." />;
  }

  if (error && !event) {
    return (
      <div className="space-y-4">
        <Link
          to="/"
          className="inline-block font-mono text-xs font-semibold uppercase tracking-wider text-saffron underline underline-offset-4"
        >
          &larr; Back to Shows
        </Link>
        <ErrorAlert message={error} onRetry={loadEvent} />
      </div>
    );
  }

  if (!event) {
    return null;
  }

  const status = getAvailabilityStatus(event);
  const isSoldOut = event.seatsAvailable <= 0;
  const isStarted = new Date(event.dateTime) <= new Date();
  const isDisabled = isSoldOut || isStarted || submitting;
  const dateParts = formatStubDate(event.dateTime);

  const numericQty = Number(tickets);
  const previewQty = Number.isFinite(numericQty) && numericQty > 0 ? numericQty : 0;
  const totalInr = event.ticketPrice * previewQty;

  const adjustTickets = (delta) => {
    const base = Number.isInteger(numericQty) && numericQty >= 1 ? numericQty : 1;
    const next = Math.min(Math.max(1, event.seatsAvailable), Math.max(1, base + delta));
    setTickets(next);
    setValidationError('');
  };

  const handleBook = async (e) => {
    e.preventDefault();
    setValidationError('');
    setError('');
    setBookingStatus('');

    const parsed = Number(tickets);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > event.seatsAvailable) {
      setValidationError(`Choose a whole number between 1 and ${event.seatsAvailable}.`);
      return;
    }

    setSubmitting(true);
    try {
      const data = await eventsApi.book(event.id, parsed);
      const booking = data.booking;
      const updatedSeats =
        booking.event && typeof booking.event.seatsAvailable === 'number'
          ? booking.event.seatsAvailable
          : Math.max(0, event.seatsAvailable - parsed);

      setEvent((prev) => ({ ...prev, seatsAvailable: updatedSeats }));
      setBookingStatus(
        `Booking confirmed: ${booking.tickets} ticket(s) for ${formatCurrency(booking.totalPrice)}.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  let buttonLabel = 'Book Tickets';
  if (isStarted) {
    buttonLabel = 'Event Started';
  } else if (isSoldOut) {
    buttonLabel = 'Sold Out';
  } else if (submitting) {
    buttonLabel = 'Booking...';
  }

  return (
    <div className="space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted hover:text-saffron focus-visible:outline-2 focus-visible:outline-saffron"
      >
        &larr; Back to All Shows
      </Link>

      <StatusBanner message={bookingStatus} onDismiss={() => setBookingStatus('')} />
      {error && <ErrorAlert message={error} />}

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Left Main Event Details */}
        <section className="space-y-6 lg:col-span-8">
          <div className="overflow-hidden rounded-2xl border border-stone-300 bg-surface">
            <PosterArtwork
              category={event.category}
              eventCode={event.eventCode}
              className="h-64 sm:h-80"
            />
            <div className="space-y-4 p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-stone-300 bg-canvas px-2.5 py-0.5 font-mono text-xs font-semibold uppercase tracking-widest">
                  {event.eventCode}
                </span>
                <span className="rounded-md bg-saffron-wash px-2.5 py-0.5 font-mono text-xs font-semibold uppercase tracking-wider text-saffron-dark">
                  {event.category}
                </span>
                <span
                  className={`rounded-full border px-3 py-0.5 font-mono text-xs font-semibold uppercase tracking-wide ${status.badgeClass}`}
                >
                  {status.label}
                </span>
              </div>

              <h1 className="font-display text-4xl font-extrabold uppercase tracking-tight text-ink sm:text-5xl">
                {event.name}
              </h1>

              <dl className="grid grid-cols-1 gap-4 border-t border-stone-200 pt-4 sm:grid-cols-3">
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
                    Venue &amp; City
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-ink">{event.venue}</dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
                    Date &amp; Time
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-ink">{dateParts.full}</dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
                    Availability
                  </dt>
                  <dd className="mt-1 font-mono text-sm font-semibold text-ink">
                    {event.seatsAvailable} {event.seatsAvailable === 1 ? 'seat' : 'seats'} available
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        {/* Right Sticky Booking Panel */}
        <aside
          aria-label="Booking summary"
          className="rounded-2xl border-2 border-ink bg-surface p-6 lg:sticky lg:top-6 lg:col-span-4"
        >
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-saffron">
            Reserve Passes
          </p>
          <h2 className="mt-1 font-display text-3xl font-extrabold uppercase tracking-tight text-ink">
            Ticket Counter
          </h2>

          <div className="mt-4 flex items-baseline justify-between border-b border-stone-200 pb-4">
            <span className="text-sm text-ink-muted">Price per ticket</span>
            <span className="font-mono text-xl font-semibold text-ink">
              {formatCurrency(event.ticketPrice)}
            </span>
          </div>

          <form noValidate onSubmit={handleBook} className="mt-5 space-y-5">
            <div>
              <label
                htmlFor="detail-tickets"
                className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink"
              >
                Tickets
              </label>
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  disabled={isDisabled || previewQty <= 1}
                  onClick={() => adjustTickets(-1)}
                  aria-label="Decrease tickets"
                  className="h-10 w-10 rounded-lg border border-stone-300 bg-canvas font-mono text-lg font-bold hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
                >
                  -
                </button>
                <input
                  id="detail-tickets"
                  type="number"
                  min={1}
                  max={Math.max(1, event.seatsAvailable)}
                  step={1}
                  disabled={isDisabled}
                  value={tickets}
                  onChange={(e) => {
                    setTickets(e.target.value);
                    if (validationError) setValidationError('');
                  }}
                  className="h-10 flex-1 rounded-lg border border-stone-300 bg-canvas px-3 text-center font-mono text-base font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-50 focus:border-saffron focus:outline-none"
                />
                <button
                  type="button"
                  disabled={isDisabled || previewQty >= event.seatsAvailable}
                  onClick={() => adjustTickets(1)}
                  aria-label="Increase tickets"
                  className="h-10 w-10 rounded-lg border border-stone-300 bg-canvas font-mono text-lg font-bold hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
                >
                  +
                </button>
              </div>
            </div>

            {validationError && (
              <p role="alert" className="font-mono text-xs font-semibold text-crimson">
                {validationError}
              </p>
            )}

            <div className="ticket-perforated-divider flex items-baseline justify-between pt-4">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Total Payable
              </span>
              <span
                data-testid="booking-total"
                className="font-mono text-2xl font-bold text-ink"
              >
                {formatCurrency(totalInr)}
              </span>
            </div>

            <button
              type="submit"
              disabled={isDisabled}
              className="w-full rounded-xl bg-saffron px-5 py-3 font-display text-xl font-bold uppercase tracking-wider text-white hover:bg-saffron-dark disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
            >
              {buttonLabel}
            </button>
          </form>

          {bookingStatus && (
            <Link
              to="/bookings"
              className="mt-4 block text-center font-mono text-xs font-semibold uppercase tracking-wider text-teal underline underline-offset-4"
            >
              Go to My Bookings &rarr;
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
