import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { INDIAN_CITIES } from '../utils/constants';

function navLinkClass({ isActive }) {
  return [
    'rounded-md px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron',
    isActive
      ? 'bg-saffron text-white'
      : 'text-stone-200 hover:bg-white/10 hover:text-white',
  ].join(' ');
}

function KataLogo() {
  return (
    <svg
      data-testid="kata-logo"
      viewBox="0 0 36 36"
      className="h-9 w-9 shrink-0"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="32" height="32" rx="7" fill="#e85d04" />
      <path
        d="M12 9v18M12 18l11-9M15 16l8 11"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Layout({ children }) {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [topSearch, setTopSearch] = useState(() => searchParams.get('name') || '');
  const selectedCity = searchParams.get('city') || '';

  useEffect(() => {
    setTopSearch(searchParams.get('name') || '');
  }, [searchParams]);

  const updateDiscoveryQuery = (updates) => {
    const next = new URLSearchParams(location.pathname === '/' ? searchParams : '');
    Object.entries(updates).forEach(([key, value]) => {
      if (value && String(value).trim()) {
        next.set(key, String(value).trim());
      } else {
        next.delete(key);
      }
    });
    const qs = next.toString();
    navigate(qs ? `/?${qs}` : '/');
  };

  const handleTopSearchSubmit = (e) => {
    e.preventDefault();
    updateDiscoveryQuery({ name: topSearch });
  };

  const handleCityChange = (e) => {
    updateDiscoveryQuery({ city: e.target.value });
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-saffron focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <header className="border-b border-stone-800 bg-ink text-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center justify-between gap-4">
            <Link
              to="/"
              className="flex min-w-0 items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
            >
              <KataLogo />
              <div className="min-w-0">
                <span className="block font-display text-2xl font-extrabold leading-none tracking-wide text-white">
                  Kata
                </span>
                <span className="mt-0.5 block text-[11px] font-medium leading-tight tracking-wide text-stone-300 sm:text-xs">
                  Event Ticket Booking System
                </span>
              </div>
            </Link>
          </div>

          {isAuthenticated ? (
            <div className="flex flex-1 flex-col gap-2.5 lg:ml-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                <form
                  onSubmit={handleTopSearchSubmit}
                  className="flex flex-1 items-center overflow-hidden rounded-lg border border-stone-700 bg-stone-900 focus-within:border-saffron"
                >
                  <label htmlFor="top-bar-search" className="sr-only">
                    Search shows
                  </label>
                  <input
                    id="top-bar-search"
                    type="search"
                    placeholder="Search shows, artists, or concerts..."
                    value={topSearch}
                    onChange={(e) => setTopSearch(e.target.value)}
                    className="w-full bg-transparent px-3.5 py-2 text-sm text-white placeholder:text-stone-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="bg-saffron px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-saffron-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
                  >
                    Find Shows
                  </button>
                </form>

                <div className="sm:w-44">
                  <label htmlFor="top-city-selector" className="sr-only">
                    Select city
                  </label>
                  <select
                    id="top-city-selector"
                    aria-label="Select city"
                    value={selectedCity}
                    onChange={handleCityChange}
                    className="w-full rounded-lg border border-stone-700 bg-stone-900 px-3 py-2 text-sm text-white focus:border-saffron focus:outline-none"
                  >
                    <option value="">All Cities</option>
                    {INDIAN_CITIES.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 lg:justify-end">
                <nav aria-label="Primary Navigation" className="flex flex-wrap items-center gap-1">
                  <NavLink to="/" end className={navLinkClass}>
                    Events
                  </NavLink>
                  <NavLink to="/bookings" className={navLinkClass}>
                    My Bookings
                  </NavLink>
                  {isAdmin && (
                    <NavLink to="/admin" className={navLinkClass}>
                      Admin
                    </NavLink>
                  )}
                </nav>

                <div className="flex items-center gap-3 border-l border-stone-700 pl-3">
                  <div className="text-right">
                    <p className="text-xs font-semibold text-white">{user.name}</p>
                    <p className="font-mono text-[10px] uppercase tracking-widest text-saffron">
                      {user.role}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-md border border-stone-600 px-3 py-1.5 font-mono text-xs uppercase tracking-wider text-stone-200 hover:border-white hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
                  >
                    Log Out
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <nav aria-label="Authentication Navigation" className="flex items-center gap-2">
              <NavLink to="/login" className={navLinkClass}>
                Sign In
              </NavLink>
              <NavLink to="/register" className={navLinkClass}>
                Register
              </NavLink>
            </nav>
          )}
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
