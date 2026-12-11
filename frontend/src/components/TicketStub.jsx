import { useState } from 'react';
import { formatCurrency, formatStubDate } from '../utils/formatters';

export function TicketStub({ event, onBook, isBooking }) {
  const [tickets, setTickets] = useState(1);
  const [validationError, setValidationError] = useState('');

  const isSoldOut = event.seatsAvailable <= 0;
  const isStarted = new Date(event.dateTime) <= new Date();
  const isDisabled = isSoldOut || isStarted || isBooking;
  const dateParts = formatStubDate(event.dateTime);

  const handleSubmit = (e) => {
    e.preventDefault();
    setValidationError('');
    const parsed = Number(tickets);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > event.seatsAvailable) {
      setValidationError(`Choose a whole number between 1 and ${event.seatsAvailable}.`);
      return;
    }
    onBook(event.id, parsed);
  };

  let buttonLabel = 'Book Tickets';
  if (isStarted) {
    buttonLabel = 'Event Started';
  } else if (isSoldOut) {
    buttonLabel = 'Sold Out';
  } else if (isBooking) {
    buttonLabel = 'Booking...';
  }

  return (
    <article
      aria-label={event.name}
      className="ticket-stub poster-rule flex flex-col overflow-hidden md:flex-row"
    >
      {/* Left Printed Date Block with Perforated Edge */}
      <div className="ticket-perforation-x ticket-perforation-y flex flex-row items-center justify-between gap-3 bg-paper-dark px-5 py-4 md:w-40 md:shrink-0 md:flex-col md:justify-center md:text-center">
        <span className="font-mono text-xs font-semibold uppercase tracking-widest text-vermilion">
          {dateParts.month}
        </span>
        <span className="font-display text-5xl font-extrabold leading-none tracking-tight text-ink">
          {dateParts.day}
        </span>
        <span className="font-mono text-xs font-medium uppercase tracking-wider text-ink-muted">
          {dateParts.weekday} / {dateParts.time}
        </span>
      </div>

      {/* Center Gig-Poster Body */}
      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="border border-ink bg-paper px-2 py-0.5 font-mono text-xs font-semibold uppercase tracking-widest text-ink">
              {event.eventCode}
            </span>
            <span className="border border-vermilion bg-vermilion-wash px-2 py-0.5 font-mono text-xs font-semibold uppercase tracking-wider text-vermilion">
              {event.category}
            </span>
            <span
              className={`ml-auto font-mono text-xs font-semibold uppercase tracking-wider ${
                isSoldOut ? 'text-vermilion' : 'text-ink-muted'
              }`}
            >
              {isSoldOut ? 'Sold Out' : `${event.seatsAvailable} seats left`}
            </span>
          </div>

          <h2 className="mt-3 font-display text-3xl font-extrabold uppercase leading-tight tracking-tight text-ink">
            {event.name}
          </h2>
          <p className="mt-1 text-sm font-medium text-ink-muted">Venue: {event.venue}</p>
        </div>

        <p className="font-mono text-xs uppercase tracking-wider text-ink-muted">
          Showtime: {dateParts.full}
        </p>
      </div>

      {/* Right Perforated Admission Stub */}
      <form
        noValidate
        onSubmit={handleSubmit}
        className="flex flex-col justify-between gap-3 border-t-2 border-dashed border-ink bg-paper p-5 md:w-56 md:shrink-0 md:border-l-2 md:border-t-0"
      >
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
            Admission
          </p>
          <p className="font-mono text-2xl font-semibold text-ink">
            {formatCurrency(event.ticketPrice)}
          </p>
        </div>

        <div className="flex items-end gap-2">
          <div className="w-20">
            <label
              htmlFor={`tickets-${event.id}`}
              className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink"
            >
              Tickets
            </label>
            <input
              id={`tickets-${event.id}`}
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
              className="mt-1 w-full border-2 border-ink bg-paper-light px-2 py-1.5 font-mono text-sm text-ink disabled:cursor-not-allowed disabled:opacity-50 focus:border-vermilion focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isDisabled}
            className="flex-1 border-2 border-ink bg-vermilion px-3 py-2 font-display text-base font-bold uppercase tracking-wider text-paper hover:bg-vermilion-dark disabled:cursor-not-allowed disabled:border-ink-muted disabled:bg-paper-dark disabled:text-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion"
          >
            {buttonLabel}
          </button>
        </div>

        {validationError && (
          <p role="alert" className="font-mono text-[11px] font-semibold text-vermilion">
            {validationError}
          </p>
        )}
      </form>
    </article>
  );
}
