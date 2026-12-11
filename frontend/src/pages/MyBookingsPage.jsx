import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { bookingsApi } from '../api/client';
import { EmptyState, ErrorAlert, LoadingNotice, StatusBanner } from '../components/StatusStates';
import { formatCurrency, formatStubDate } from '../utils/formatters';

function canCancelBooking(booking) {
  if (booking.status !== 'confirmed' || !booking.event || !booking.event.dateTime) {
    return false;
  }
  return new Date(booking.event.dateTime) > new Date();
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

  return (
    <div className="space-y-6">
      <header className="border-b-2 border-ink pb-4">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-vermilion">
          Patron Ledger // Reservations
        </p>
        <h1 className="mt-1 font-display text-5xl font-extrabold uppercase tracking-tight text-ink">
          My Bookings
        </h1>
      </header>

      <StatusBanner message={statusMessage} onDismiss={() => setStatusMessage('')} />
      <ErrorAlert message={error} onRetry={loadBookings} />

      {loading ? (
        <LoadingNotice label="Loading your ticket stubs..." />
      ) : bookings.length === 0 ? (
        <EmptyState
          title="No bookings yet"
          description="Reserve seats from the upcoming show schedule to view your passes here."
          actionLabel="Browse Upcoming Events"
          onAction={() => navigate('/')}
        />
      ) : (
        <section aria-label="My bookings list" className="space-y-4">
          {bookings.map((booking) => {
            const eventTitle = booking.event ? booking.event.name : 'Archived Event';
            const eventCode = booking.event ? booking.event.eventCode : 'ARCHIVED';
            const venue = booking.event ? booking.event.venue : 'Venue unavailable';
            const showtime = booking.event ? formatStubDate(booking.event.dateTime).full : 'Past event';
            const bookedDate = formatStubDate(booking.bookedAt).full;
            const cancellable = canCancelBooking(booking);
            const isCancelled = booking.status === 'cancelled';

            return (
              <article
                key={booking.id}
                aria-label={eventTitle}
                className="ticket-stub poster-rule flex flex-col justify-between gap-4 p-5 md:flex-row md:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="border border-ink bg-paper px-2 py-0.5 font-mono text-xs font-semibold uppercase tracking-widest">
                      {eventCode}
                    </span>
                    <span
                      className={`border px-2 py-0.5 font-mono text-xs font-semibold uppercase tracking-widest ${
                        isCancelled
                          ? 'border-ink-muted bg-paper-dark text-ink-muted line-through'
                          : 'border-vermilion bg-vermilion-wash text-vermilion'
                      }`}
                    >
                      {booking.status}
                    </span>
                  </div>

                  <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight text-ink">
                    {eventTitle}
                  </h2>

                  <p className="text-sm text-ink-muted">
                    {venue} &mdash; Showtime: {showtime}
                  </p>
                  <p className="font-mono text-xs uppercase tracking-wider text-ink-muted">
                    Booked: {bookedDate}
                  </p>
                </div>

                <div className="flex flex-col items-start gap-3 border-t-2 border-dashed border-ink pt-4 md:items-end md:border-l-2 md:border-t-0 md:pl-6 md:pt-0">
                  <div className="md:text-right">
                    <p className="font-mono text-xs uppercase tracking-wider text-ink-muted">
                      {booking.tickets} {booking.tickets === 1 ? 'Ticket' : 'Tickets'}
                    </p>
                    <p className="font-mono text-2xl font-semibold text-ink">
                      {formatCurrency(booking.totalPrice)}
                    </p>
                  </div>

                  {cancellable && (
                    <button
                      type="button"
                      disabled={cancellingId === booking.id}
                      onClick={() => handleCancel(booking.id)}
                      className="border-2 border-ink bg-paper px-4 py-1.5 font-display text-base font-bold uppercase tracking-wider text-vermilion hover:bg-vermilion hover:text-paper disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion"
                    >
                      {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
