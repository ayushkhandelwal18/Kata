import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ErrorAlert } from '../components/StatusStates';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login({ email, password });
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-md rounded-2xl border border-stone-300 bg-surface p-6 sm:p-8">
      <p className="font-mono text-xs font-semibold uppercase tracking-widest text-saffron">
        MANCH // Sign In
      </p>
      <h1 className="mt-1 font-display text-4xl font-extrabold uppercase tracking-tight text-ink">
        Member Entry
      </h1>
      <p className="mt-2 text-sm text-ink-muted">
        Sign in to discover movies, concerts, comedy, and live shows across India.
      </p>

      <div className="mt-5">
        <ErrorAlert message={error} />
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted"
          >
            Email
          </label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 bg-canvas px-3 py-2 text-sm text-ink focus:border-saffron focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted"
          >
            Password
          </label>
          <input
            id="login-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 bg-canvas px-3 py-2 text-sm text-ink focus:border-saffron focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-saffron px-4 py-2.5 font-display text-lg font-bold uppercase tracking-wider text-white hover:bg-saffron-dark disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
        >
          {submitting ? 'Signing In...' : 'Sign In'}
        </button>
      </form>

      <p className="ticket-perforated-divider mt-6 pt-4 text-sm text-ink-muted">
        New to MANCH?{' '}
        <Link
          to="/register"
          className="font-semibold text-saffron underline underline-offset-4 hover:text-saffron-dark"
        >
          Create an account
        </Link>
      </p>
    </section>
  );
}
