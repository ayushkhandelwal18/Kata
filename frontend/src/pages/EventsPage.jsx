import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { eventsApi } from '../api/client';
import { EventFilters } from '../components/EventFilters';
import { EventPosterCard, getAvailabilityStatus } from '../components/EventPosterCard';
import { PosterArtwork } from '../components/PosterArtwork';
import { EmptyState, ErrorAlert, LoadingNotice } from '../components/StatusStates';
import { EVENT_CATEGORIES } from '../utils/constants';
import { formatCurrency, formatStubDate } from '../utils/formatters';

function buildFiltersFromParams(searchParams) {
  return {
    name: searchParams.get('name') || '',
    venue: searchParams.get('venue') || searchParams.get('city') || '',
    category: searchParams.get('category') || '',
    startDate: searchParams.get('startDate') || '',
    endDate: searchParams.get('endDate') || '',
    minPrice: searchParams.get('minPrice') || '',
    maxPrice: searchParams.get('maxPrice') || '',
  };
}

function hasActiveFilters(filters) {
  return Object.values(filters).some((value) => String(value).trim() !== '');
}

function groupEventsByCategory(events) {
  const buckets = new Map();
  EVENT_CATEGORIES.forEach((cat) => buckets.set(cat.value, []));

  events.forEach((event) => {
    const key = (event.category || 'other').toLowerCase();
    if (!buckets.has(key)) {
      buckets.set(key, []);
    }
    buckets.get(key).push(event);
  });

  return Array.from(buckets.entries())
    .filter(([, list]) => list.length > 0)
    .map(([category, list]) => {
      const found = EVENT_CATEGORIES.find((c) => c.value === category);
      return {
        category,
        label: found ? found.label : category,
        events: list,
      };
    });
}

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [events, setEvents] = useState([]);
  const [filters, setFilters] = useState(() => buildFiltersFromParams(searchParams));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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
    const urlFilters = buildFiltersFromParams(searchParams);
    setFilters(urlFilters);
    loadEvents(urlFilters);
  }, [searchParams, loadEvents]);

  const syncUrlParams = (nextFilters) => {
    const next = new URLSearchParams();
    Object.entries(nextFilters).forEach(([key, value]) => {
      if (value && String(value).trim()) {
        next.set(key, String(value).trim());
      }
    });
    setSearchParams(next);
  };

  const handleSearch = () => {
    syncUrlParams(filters);
  };

  const handleSelectCategory = (category) => {
    const nextFilters = { ...filters, category };
    setFilters(nextFilters);
    syncUrlParams(nextFilters);
  };

  const handleReset = () => {
    const empty = {
      name: '',
      venue: '',
      category: '',
      startDate: '',
      endDate: '',
      minPrice: '',
      maxPrice: '',
    };
    setFilters(empty);
    setSearchParams(new URLSearchParams());
  };

  const featuredEvent = useMemo(() => {
    if (events.length === 0) return null;
    return events.find((ev) => ev.seatsAvailable > 0) || events[0];
  }, [events]);

  const categoryRows = useMemo(() => groupEventsByCategory(events), [events]);

  return (
    <div className="space-y-8">
      {/* Featured Banner */}
      {!loading && featuredEvent && (
        <section
          aria-label="Featured Show"
          className="overflow-hidden rounded-2xl border border-stone-800 bg-ink text-white"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <PosterArtwork
                category={featuredEvent.category}
                eventCode={featuredEvent.eventCode}
                className="h-56 lg:h-full lg:min-h-[260px]"
              />
            </div>

            <div className="flex flex-col justify-between gap-5 p-6 sm:p-8 lg:col-span-7">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-saffron px-3 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-widest text-white">
                    Featured Show
                  </span>
                  <span className="rounded-full border border-stone-600 px-3 py-0.5 font-mono text-[11px] uppercase tracking-wider text-stone-300">
                    {featuredEvent.category}
                  </span>
                  <span className="font-mono text-xs uppercase tracking-wider text-amber-300">
                    {getAvailabilityStatus(featuredEvent).label}
                  </span>
                </div>

                <h1 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
                  {featuredEvent.name}
                </h1>
                <p className="mt-2 text-sm text-stone-300">
                  {featuredEvent.venue} &middot; {formatStubDate(featuredEvent.dateTime).full}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-stone-800 pt-4">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-widest text-stone-400">
                    Tickets Starting At
                  </p>
                  <p className="font-mono text-2xl font-semibold text-white">
                    {formatCurrency(featuredEvent.ticketPrice)}
                  </p>
                </div>

                <Link
                  to={`/events/${featuredEvent.id}`}
                  className="rounded-lg bg-saffron px-6 py-3 font-display text-lg font-bold uppercase tracking-wider text-white hover:bg-saffron-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
                >
                  View &amp; Book
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      <EventFilters
        filters={filters}
        onChange={setFilters}
        onSelectCategory={handleSelectCategory}
        onSearch={handleSearch}
        onReset={handleReset}
      />

      <ErrorAlert message={error} onRetry={() => loadEvents(filters)} />

      {loading ? (
        <LoadingNotice label="Loading upcoming shows across India..." />
      ) : events.length === 0 ? (
        <EmptyState
          title="No upcoming events found"
          description="Try selecting another city, category, or price range."
          actionLabel={hasActiveFilters(filters) ? 'Reset Filters' : undefined}
          onAction={hasActiveFilters(filters) ? handleReset : undefined}
        />
      ) : (
        <div className="space-y-10">
          {categoryRows.map((group) => (
            <section
              key={group.category}
              aria-label={`${group.label} shows`}
              className="space-y-4"
            >
              <div className="flex items-baseline justify-between border-b border-stone-300 pb-2">
                <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight text-ink">
                  {group.label}
                </h2>
                <span className="font-mono text-xs uppercase tracking-wider text-ink-muted">
                  {group.events.length} {group.events.length === 1 ? 'show' : 'shows'}
                </span>
              </div>

              <div className="flex snap-x gap-4 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-3 xl:grid-cols-4">
                {group.events.map((event) => (
                  <EventPosterCard key={event.id} event={event} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
