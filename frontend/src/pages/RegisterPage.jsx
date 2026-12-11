import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ErrorAlert } from '../components/StatusStates';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register({ name, email, password });
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-md border-2 border-ink bg-paper-light p-6 poster-rule sm:p-8">
      <p className="font-mono text-xs font-semibold uppercase tracking-widest text-vermilion">
        Box Office Window // Registration
      </p>
      <h1 className="mt-1 font-display text-4xl font-extrabold uppercase tracking-tight text-ink">
        Open Ticket Pass
      </h1>
      <p className="mt-2 text-sm text-ink-muted">
        Register a patron account to reserve seats for upcoming shows.
      </p>

      <div className="mt-5">
        <ErrorAlert message={error} />
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="register-name"
            className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink"
          >
            Full Name
          </label>
          <input
            id="register-name"
            type="text"
            required
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full border-2 border-ink bg-paper px-3 py-2 text-sm text-ink focus:border-vermilion focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="register-email"
            className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink"
          >
            Email
          </label>
          <input
            id="register-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full border-2 border-ink bg-paper px-3 py-2 text-sm text-ink focus:border-vermilion focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="register-password"
            className="block font-mono text-xs font-semibold uppercase tracking-wider text-ink"
          >
            Password
          </label>
          <input
            id="register-password"
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full border-2 border-ink bg-paper px-3 py-2 text-sm text-ink focus:border-vermilion focus:outline-none"
          />
          <p className="mt-1 font-mono text-[11px] text-ink-muted">Minimum 6 characters.</p>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full border-2 border-ink bg-vermilion px-4 py-2.5 font-display text-lg font-bold uppercase tracking-wider text-paper hover:bg-vermilion-dark disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion"
        >
          {submitting ? 'Creating Account...' : 'Create Account'}
        </button>
      </form>

      <p className="mt-6 border-t-2 border-dashed border-ink pt-4 text-sm text-ink-muted">
        Already have a pass?{' '}
        <Link
          to="/login"
          className="font-semibold text-vermilion underline underline-offset-4 hover:text-vermilion-dark"
        >
          Sign in here
        </Link>
      </p>
    </section>
  );
}
