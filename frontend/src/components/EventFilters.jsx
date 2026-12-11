import { EVENT_CATEGORIES } from '../utils/constants';

export function EventFilters({ filters, onChange, onSearch, onReset }) {
  const handleField = (field) => (e) => {
    onChange({ ...filters, [field]: e.target.value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearch();
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Search and filter upcoming events"
      className="border-2 border-ink bg-paper-light p-5 poster-rule"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink pb-3">
        <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-ink">
          Filter Show Listings
        </h2>
        <button
          type="button"
          onClick={onReset}
          className="border border-ink bg-paper px-3 py-1 font-mono text-xs font-semibold uppercase tracking-wider hover:bg-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion"
        >
          Clear Filters
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="filter-name"
            className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink"
          >
            Event Name
          </label>
          <input
            id="filter-name"
            type="text"
            placeholder="e.g. Velvet Noise"
            value={filters.name}
            onChange={handleField('name')}
            className="mt-1 w-full border-2 border-ink bg-paper px-3 py-1.5 text-sm text-ink focus:border-vermilion focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="filter-venue"
            className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink"
          >
            Venue
          </label>
          <input
            id="filter-venue"
            type="text"
            placeholder="e.g. Town Hall"
            value={filters.venue}
            onChange={handleField('venue')}
            className="mt-1 w-full border-2 border-ink bg-paper px-3 py-1.5 text-sm text-ink focus:border-vermilion focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="filter-category"
            className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink"
          >
            Category
          </label>
          <select
            id="filter-category"
            value={filters.category}
            onChange={handleField('category')}
            className="mt-1 w-full border-2 border-ink bg-paper px-3 py-1.5 text-sm text-ink focus:border-vermilion focus:outline-none"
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
              className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink"
            >
              Min Price
            </label>
            <input
              id="filter-min-price"
              type="number"
              min="0"
              step="0.01"
              value={filters.minPrice}
              onChange={handleField('minPrice')}
              className="mt-1 w-full border-2 border-ink bg-paper px-2.5 py-1.5 font-mono text-sm text-ink focus:border-vermilion focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="filter-max-price"
              className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink"
            >
              Max Price
            </label>
            <input
              id="filter-max-price"
              type="number"
              min="0"
              step="0.01"
              value={filters.maxPrice}
              onChange={handleField('maxPrice')}
              className="mt-1 w-full border-2 border-ink bg-paper px-2.5 py-1.5 font-mono text-sm text-ink focus:border-vermilion focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="filter-start-date"
            className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink"
          >
            From Date
          </label>
          <input
            id="filter-start-date"
            type="date"
            value={filters.startDate}
            onChange={handleField('startDate')}
            className="mt-1 w-full border-2 border-ink bg-paper px-3 py-1.5 font-mono text-sm text-ink focus:border-vermilion focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="filter-end-date"
            className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink"
          >
            To Date
          </label>
          <input
            id="filter-end-date"
            type="date"
            value={filters.endDate}
            onChange={handleField('endDate')}
            className="mt-1 w-full border-2 border-ink bg-paper px-3 py-1.5 font-mono text-sm text-ink focus:border-vermilion focus:outline-none"
          />
        </div>

        <div className="flex items-end sm:col-span-2">
          <button
            type="submit"
            className="w-full border-2 border-ink bg-vermilion px-5 py-2 font-display text-lg font-bold uppercase tracking-wider text-paper hover:bg-vermilion-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion"
          >
            Search Listings
          </button>
        </div>
      </div>
    </form>
  );
}
