import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { bookingsApi } from '../api/client';
import { EmptyState, ErrorAlert, LoadingNotice, StatusBanner } from '../components/StatusStates';
import { formatCurrency, formatStubDate } from '../utils/formatters';

function BookingCard({ booking, cancellable, cancellingId, onCancel }) {
  const eventTitle = booking.event ? booking.event.name : 'Archived Event';
  const eventCode = booking.event ? booking.event.eventCode : 'ARCHIVED';
  const venue = booking.event ? booking.event.venue : 'Venue unavailable';
  const showtime = booking.event ? formatStubDate(booking.event.dateTime).full : 'Past event';
  const bookedDate = formatStubDate(booking.bookedAt).full;
  const isCancelled = booking.status === 'cancelled';

  return (
    <article
      aria-label={eventTitle}
      className="flex flex-col justify-between gap-4 rounded-xl border border-stone-300 bg-surface p-5 md:flex-row md:items-center"
    >
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded border border-stone-300 bg-canvas px-2 py-0.5 font-mono text-xs font-semibold uppercase tracking-widest text-ink">
            {eventCode}
          </span>
          <span
            className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider ${
              isCancelled
                ? 'border-stone-300 bg-surface-muted text-ink-muted line-through'
                : 'border-teal/30 bg-teal-wash text-teal'
            }`}
          >
            {booking.status}
          </span>
        </div>

        <h3 className="font-display text-2xl font-bold uppercase tracking-tight text-ink">
          {booking.event && booking.event.id ? (
            <Link to={`/events/${booking.event.id}`} className="hover:text-saffron">
              {eventTitle}
            </Link>
          ) : (
            eventTitle
          )}
        </h3>

        <p className="text-sm text-ink-muted">
          {venue} &middot; Showtime: {showtime}
        </p>
        <p className="font-mono text-xs uppercase tracking-wider text-ink-muted">
          Booked on {bookedDate}
        </p>
      </div>

      <div className="ticket-perforated-divider flex flex-col items-start gap-3 pt-4 md:items-end md:border-l-2 md:border-t-0 md:border-dashed md:border-stone-300 md:pl-6 md:pt-0">
        <div className="md:text-right">
          <p className="font-mono text-xs uppercase tracking-wider text-ink-muted">
            {booking.tickets} {booking.tickets === 1 ? 'Ticket' : 'Tickets'}
          </p>
          <p className="font-mono text-2xl font-bold text-ink">
            {formatCurrency(booking.totalPrice)}
          </p>
        </div>

        {cancellable && (
          <button
            type="button"
            disabled={cancellingId === booking.id}
            onClick={() => onCancel(booking.id)}
            className="rounded-lg border border-crimson bg-crimson-wash px-4 py-1.5 font-display text-sm font-bold uppercase tracking-wider text-crimson hover:bg-crimson hover:text-white disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
          >
            {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
          </button>
        )}
      </div>
    </article>
  );
}

export function MyBookingsPage() {
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [cancellingId, setCancellingId] = useState(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await bookingsApi.listMine();
      setBookings(data.bookings || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleCancel = async (bookingId) => {
    setError('');
    setStatusMessage('');
    setCancellingId(bookingId);
    try {
      const data = await bookingsApi.cancel(bookingId);
      const updated = data.booking;
      setBookings((prev) =>
        prev.map((item) => (item.id === bookingId ? { ...item, ...updated } : item))
      );
      setStatusMessage('Booking cancelled and seats returned to box office.');
    } catch (err) {
      setError(err.message);
    } finally {
      setCancellingId(null);
    }
  };

  const { upcomingBookings, pastBookings, cancelledBookings } = useMemo(() => {
    const now = new Date();
    const upcoming = [];
    const past = [];
    const cancelled = [];

    bookings.forEach((booking) => {
      if (booking.status === 'cancelled') {
        cancelled.push(booking);
      } else if (booking.event && booking.event.dateTime && new Date(booking.event.dateTime) > now) {
        upcoming.push(booking);
      } else {
        past.push(booking);
      }
    });

    return {
      upcomingBookings: upcoming,
      pastBookings: past,
      cancelledBookings: cancelled,
    };
  }, [bookings]);

  return (
    <div className="space-y-8">
      <header className="border-b border-stone-300 pb-4">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-saffron">
          Patron Ledger // Reservations
        </p>
        <h1 className="mt-1 font-display text-5xl font-extrabold uppercase tracking-tight text-ink">
          My Bookings
        </h1>
      </header>

      <StatusBanner message={statusMessage} onDismiss={() => setStatusMessage('')} />
      <ErrorAlert message={error} onRetry={loadBookings} />

      {loading ? (
        <LoadingNotice label="Loading your ticket passes..." />
      ) : bookings.length === 0 ? (
        <EmptyState
          title="No bookings yet"
          description="Explore upcoming shows across India to reserve your first pass."
          actionLabel="Browse Upcoming Shows"
          onAction={() => navigate('/')}
        />
      ) : (
        <div className="space-y-10">
          <section aria-label="Upcoming bookings" className="space-y-4">
            <div className="flex items-baseline justify-between border-b border-stone-300 pb-2">
              <h2 className="font-display text-3xl font-bold uppercase tracking-tight text-ink">
                Upcoming ({upcomingBookings.length})
              </h2>
              <span className="font-mono text-xs uppercase tracking-wider text-ink-muted">
                Cancellable before showtime
              </span>
            </div>
            {upcomingBookings.length === 0 ? (
              <p className="rounded-xl border border-dashed border-stone-300 bg-surface p-5 text-sm text-ink-muted">
                No upcoming confirmed bookings.
              </p>
            ) : (
              <div className="space-y-4">
                {upcomingBookings.map((booking) => (
                  <BookingCard
                    key={booking.id}
                    booking={booking}
                    cancellable
                    cancellingId={cancellingId}
                    onCancel={handleCancel}
                  />
                ))}
              </div>
            )}
          </section>

          <section aria-label="Past bookings" className="space-y-4">
            <div className="flex items-baseline justify-between border-b border-stone-300 pb-2">
              <h2 className="font-display text-3xl font-bold uppercase tracking-tight text-ink">
                Past ({pastBookings.length})
              </h2>
              <span className="font-mono text-xs uppercase tracking-wider text-ink-muted">
                Completed shows
              </span>
            </div>
            {pastBookings.length === 0 ? (
              <p className="rounded-xl border border-dashed border-stone-300 bg-surface p-5 text-sm text-ink-muted">
                No past bookings recorded.
              </p>
            ) : (
              <div className="space-y-4">
                {pastBookings.map((booking) => (
                  <BookingCard
                    key={booking.id}
                    booking={booking}
                    cancellable={false}
                    cancellingId={cancellingId}
                    onCancel={handleCancel}
                  />
                ))}
              </div>
            )}
          </section>

          <section aria-label="Cancelled bookings" className="space-y-4">
            <div className="flex items-baseline justify-between border-b border-stone-300 pb-2">
              <h2 className="font-display text-3xl font-bold uppercase tracking-tight text-ink">
                Cancelled ({cancelledBookings.length})
              </h2>
              <span className="font-mono text-xs uppercase tracking-wider text-ink-muted">
                Seats returned
              </span>
            </div>
            {cancelledBookings.length === 0 ? (
              <p className="rounded-xl border border-dashed border-stone-300 bg-surface p-5 text-sm text-ink-muted">
                No cancelled bookings.
              </p>
            ) : (
              <div className="space-y-4">
                {cancelledBookings.map((booking) => (
                  <BookingCard
                    key={booking.id}
                    booking={booking}
                    cancellable={false}
                    cancellingId={cancellingId}
                    onCancel={handleCancel}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
