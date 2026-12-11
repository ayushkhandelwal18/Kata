import { useCallback, useEffect, useState } from 'react';
import { eventsApi } from '../api/client';
import { EventFilters } from '../components/EventFilters';
import { TicketStub } from '../components/TicketStub';
import { EmptyState, ErrorAlert, LoadingNotice, StatusBanner } from '../components/StatusStates';
import { formatCurrency } from '../utils/formatters';

const INITIAL_FILTERS = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

function hasActiveFilters(filters) {
  return Object.values(filters).some((value) => String(value).trim() !== '');
}

export function EventsPage() {
  const [events, setEvents] = useState([]);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [bookingEventId, setBookingEventId] = useState(null);

  const loadEvents = useCallback(async (activeFilters) => {
    setLoading(true);
    setError('');
    try {
      const data = hasActiveFilters(activeFilters)
        ? await eventsApi.search(activeFilters)
        : await eventsApi.listUpcoming();
      setEvents(data.events || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents(INITIAL_FILTERS);
  }, [loadEvents]);

  const handleSearch = () => {
    loadEvents(filters);
  };

  const handleReset = () => {
    setFilters(INITIAL_FILTERS);
    loadEvents(INITIAL_FILTERS);
  };

  const handleBook = async (eventId, tickets) => {
    setError('');
    setStatusMessage('');
    setBookingEventId(eventId);
    try {
      const data = await eventsApi.book(eventId, tickets);
      const booking = data.booking;
      setEvents((prev) =>
        prev.map((item) => {
          if (item.id !== eventId) {
            return item;
          }
          const updatedSeats =
            booking.event && typeof booking.event.seatsAvailable === 'number'
              ? booking.event.seatsAvailable
              : Math.max(0, item.seatsAvailable - tickets);
          return { ...item, seatsAvailable: updatedSeats };
        })
      );
      setStatusMessage(
        `Booking confirmed: ${booking.tickets} ticket(s) for ${booking.event.name} (${formatCurrency(
          booking.totalPrice
        )})`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBookingEventId(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="border-b-2 border-ink pb-4">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-vermilion">
          Season Schedule // Upcoming Shows
        </p>
        <h1 className="mt-1 font-display text-5xl font-extrabold uppercase tracking-tight text-ink">
          Now Booking
        </h1>
      </header>

      <EventFilters
        filters={filters}
        onChange={setFilters}
        onSearch={handleSearch}
        onReset={handleReset}
      />

      <StatusBanner message={statusMessage} onDismiss={() => setStatusMessage('')} />
      <ErrorAlert message={error} onRetry={() => loadEvents(filters)} />

      {loading ? (
        <LoadingNotice label="Loading upcoming events..." />
      ) : events.length === 0 ? (
        <EmptyState
          title="No upcoming events found"
          description="Try widening your date, venue, or price filters."
          actionLabel={hasActiveFilters(filters) ? 'Reset Filters' : undefined}
          onAction={hasActiveFilters(filters) ? handleReset : undefined}
        />
      ) : (
        <section aria-label="Upcoming events list" className="space-y-5">
          {events.map((event) => (
            <TicketStub
              key={event.id}
              event={event}
              onBook={handleBook}
              isBooking={bookingEventId === event.id}
            />
          ))}
        </section>
      )}
    </div>
  );
}
