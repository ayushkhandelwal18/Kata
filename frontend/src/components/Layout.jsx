import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function navLinkClass({ isActive }) {
  return [
    'border-2 px-3 py-1.5 font-display text-base font-bold uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion',
    isActive
      ? 'border-ink bg-ink text-paper'
      : 'border-transparent text-ink hover:border-ink hover:bg-paper-dark',
  ].join(' ');
}

export function Layout({ children }) {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-paper text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:border-2 focus:border-ink focus:bg-vermilion focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:font-semibold focus:uppercase focus:text-paper"
      >
        Skip to main content
      </a>

      <header className="border-b-4 border-ink bg-paper-light">
        <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-4 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center justify-between gap-4">
            <Link
              to="/"
              className="group flex items-baseline gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion"
            >
              <span className="border-2 border-ink bg-vermilion px-2.5 py-0.5 font-mono text-xs font-semibold uppercase tracking-widest text-paper">
                ADMIT ONE
              </span>
              <span className="font-display text-3xl font-extrabold uppercase tracking-tight text-ink">
                THE BOX OFFICE
              </span>
            </Link>
          </div>

          {isAuthenticated ? (
            <nav aria-label="Primary Navigation" className="flex flex-wrap items-center gap-2">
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

              <div className="ml-auto flex items-center gap-3 border-l-2 border-ink pl-3 md:ml-2">
                <div className="text-right">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink">
                    {user.name}
                  </p>
                  <p className="font-mono text-[11px] uppercase tracking-widest text-vermilion">
                    {user.role}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="border-2 border-ink bg-paper px-3 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider hover:bg-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion"
                >
                  Log Out
                </button>
              </div>
            </nav>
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

      <main id="main-content" className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
