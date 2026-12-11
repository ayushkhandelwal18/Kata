import { EVENT_CATEGORIES } from '../utils/constants';

export function EventFilters({ filters, onChange, onSelectCategory, onSearch, onReset }) {
  const handleField = (field) => (e) => {
    onChange({ ...filters, [field]: e.target.value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearch();
  };

  return (
    <section aria-label="Category chips and show filters" className="space-y-4">
      {/* Category Chips */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Event categories">
        <button
          type="button"
          aria-pressed={filters.category === ''}
          onClick={() => onSelectCategory('')}
          className={`rounded-full border px-4 py-1.5 text-xs font-semibold uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron ${
            filters.category === ''
              ? 'border-ink bg-ink text-white'
              : 'border-stone-300 bg-surface text-ink hover:border-ink'
          }`}
        >
          All
        </button>
        {EVENT_CATEGORIES.map((cat) => {
          const active = filters.category === cat.value;
          return (
            <button
              key={cat.value}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectCategory(cat.value)}
              className={`rounded-full border px-4 py-1.5 text-xs font-semibold uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron ${
                active
                  ? 'border-saffron bg-saffron text-white'
                  : 'border-stone-300 bg-surface text-ink hover:border-ink'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Advanced Filters */}
      <form
        onSubmit={handleSubmit}
        aria-label="Search and filter upcoming events"
        className="rounded-xl border border-stone-300 bg-surface p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide text-ink">
            Refine Your Search
          </h2>
          <button
            type="button"
            onClick={onReset}
            className="rounded-md border border-stone-300 bg-canvas px-3 py-1 font-mono text-xs font-semibold uppercase tracking-wider text-ink hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
          >
            Clear Filters
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="filter-name"
              className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted"
            >
              Event Name
            </label>
            <input
              id="filter-name"
              type="text"
              placeholder="e.g. Monsoon Express"
              value={filters.name}
              onChange={handleField('name')}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-canvas px-3 py-1.5 text-sm text-ink focus:border-saffron focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="filter-venue"
              className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted"
            >
              Venue / City
            </label>
            <input
              id="filter-venue"
              type="text"
              placeholder="e.g. Mumbai or NCPA"
              value={filters.venue}
              onChange={handleField('venue')}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-canvas px-3 py-1.5 text-sm text-ink focus:border-saffron focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="filter-category"
              className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted"
            >
              Category
            </label>
            <select
              id="filter-category"
              value={filters.category}
              onChange={handleField('category')}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-canvas px-3 py-1.5 text-sm text-ink focus:border-saffron focus:outline-none"
            >
              <option value="">All Categories</option>
              {EVENT_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="filter-min-price"
                className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted"
              >
                Min Price (INR)
              </label>
              <input
                id="filter-min-price"
                type="number"
                min="0"
                step="1"
                value={filters.minPrice}
                onChange={handleField('minPrice')}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-canvas px-2.5 py-1.5 font-mono text-sm text-ink focus:border-saffron focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="filter-max-price"
                className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted"
              >
                Max Price (INR)
              </label>
              <input
                id="filter-max-price"
                type="number"
                min="0"
                step="1"
                value={filters.maxPrice}
                onChange={handleField('maxPrice')}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-canvas px-2.5 py-1.5 font-mono text-sm text-ink focus:border-saffron focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="filter-start-date"
              className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted"
            >
              From Date
            </label>
            <input
              id="filter-start-date"
              type="date"
              value={filters.startDate}
              onChange={handleField('startDate')}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-canvas px-3 py-1.5 font-mono text-sm text-ink focus:border-saffron focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="filter-end-date"
              className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted"
            >
              To Date
            </label>
            <input
              id="filter-end-date"
              type="date"
              value={filters.endDate}
              onChange={handleField('endDate')}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-canvas px-3 py-1.5 font-mono text-sm text-ink focus:border-saffron focus:outline-none"
            />
          </div>

          <div className="flex items-end sm:col-span-2">
            <button
              type="submit"
              className="w-full rounded-lg bg-ink px-5 py-2 font-display text-base font-bold uppercase tracking-wider text-white hover:bg-saffron focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
            >
              Apply Filters
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
