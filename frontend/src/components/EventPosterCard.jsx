import { Link } from 'react-router-dom';
import { PosterArtwork } from './PosterArtwork';
import { formatCurrency, formatStubDate } from '../utils/formatters';

export function getAvailabilityStatus(event) {
  const isStarted = new Date(event.dateTime) <= new Date();
  const isSoldOut = event.seatsAvailable <= 0;
  const isFewLeft = !isStarted && !isSoldOut && event.seatsAvailable <= 5;

  if (isStarted) {
    return {
      key: 'started',
      label: 'Event started',
      badgeClass: 'bg-surface-muted text-ink-muted border-stone-300',
    };
  }
  if (isSoldOut) {
    return {
      key: 'sold-out',
      label: 'Sold out',
      badgeClass: 'bg-crimson-wash text-crimson border-crimson/30',
    };
  }
  if (isFewLeft) {
    return {
      key: 'few-left',
      label: `Few seats left (${event.seatsAvailable})`,
      badgeClass: 'bg-saffron-wash text-saffron-dark border-saffron/40',
    };
  }
  return {
    key: 'available',
    label: `${event.seatsAvailable} seats left`,
    badgeClass: 'bg-teal-wash text-teal border-teal/30',
  };
}

export function EventPosterCard({ event }) {
  const dateParts = formatStubDate(event.dateTime);
  const status = getAvailabilityStatus(event);

  return (
    <article
      aria-label={event.name}
      className="poster-card flex w-72 shrink-0 snap-start flex-col overflow-hidden rounded-xl sm:w-auto"
    >
      <Link to={`/events/${event.id}`} className="block focus-visible:outline-2 focus-visible:outline-saffron">
        <PosterArtwork category={event.category} eventCode={event.eventCode} className="h-40" />
      </Link>

      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              {dateParts.month} {dateParts.day} &middot; {dateParts.time}
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${status.badgeClass}`}
            >
              {status.label}
            </span>
          </div>

          <h3 className="mt-2 font-display text-2xl font-bold leading-tight tracking-tight text-ink">
            <Link
              to={`/events/${event.id}`}
              className="hover:text-saffron focus-visible:outline-2 focus-visible:outline-saffron"
            >
              {event.name}
            </Link>
          </h3>

          <p className="mt-1 line-clamp-1 text-xs font-medium text-ink-muted">{event.venue}</p>
        </div>

        <div className="ticket-perforated-divider flex items-center justify-between gap-2 pt-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-ink-muted">From</p>
            <p className="font-mono text-base font-semibold text-ink">
              {formatCurrency(event.ticketPrice)}
            </p>
          </div>

          <Link
            to={`/events/${event.id}`}
            className={`rounded-lg px-3.5 py-2 font-display text-sm font-bold uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron ${
              status.key === 'sold-out' || status.key === 'started'
                ? 'border border-stone-300 bg-surface-muted text-ink-muted hover:border-ink hover:text-ink'
                : 'bg-saffron text-white hover:bg-saffron-dark'
            }`}
          >
            {status.key === 'sold-out'
              ? 'Sold Out'
              : status.key === 'started'
                ? 'View Show'
                : 'Book Now'}
          </Link>
        </div>
      </div>
    </article>
  );
}
