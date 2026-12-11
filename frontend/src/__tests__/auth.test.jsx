import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';

function renderAuthRoute(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('Authentication Forms', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('submits registration without sending any role field and redirects to events', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          token: 'new-token',
          user: { id: 'u1', name: 'Clara', email: 'clara@example.com', role: 'user' },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: [] }),
      });

    renderAuthRoute('/register');

    await user.type(screen.getByLabelText(/full name/i), 'Clara');
    await user.type(screen.getByLabelText(/email/i), 'clara@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Secret123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/auth\/register$/);
    const body = JSON.parse(options.body);
    expect(body).toEqual({
      name: 'Clara',
      email: 'clara@example.com',
      password: 'Secret123!',
    });
    expect(body.role).toBeUndefined();

    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();
  });

  it('displays server errors on failed login', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ error: 'Invalid email or password' }),
    });

    renderAuthRoute('/login');

    await user.type(screen.getByLabelText(/email/i), 'wrong@example.com');
    await user.type(screen.getByLabelText(/password/i), 'BadPass123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid email or password/i);
  });

  it('displays Kata branding, K logo, and Event Ticket Booking System subtitle on header, login, and register', () => {
    const first = renderAuthRoute('/login');

    expect(screen.getByTestId('kata-logo')).toBeInTheDocument();
    expect(screen.getByText('Kata')).toBeInTheDocument();
    expect(screen.getByText('Event Ticket Booking System')).toBeInTheDocument();
    expect(screen.getByText(/Kata \/\/ Sign In/i)).toBeInTheDocument();
    expect(screen.getByText(/New to Kata\?/i)).toBeInTheDocument();
    expect(screen.queryByText(/MANCH/i)).toBeNull();
    expect(screen.queryByText(/India Box Office/i)).toBeNull();

    first.unmount();

    renderAuthRoute('/register');
    expect(screen.getByText(/Kata \/\/ Registration/i)).toBeInTheDocument();
    expect(screen.getByText(/Register a user account to book tickets across India/i)).toBeInTheDocument();
    expect(screen.queryByText(/patron/i)).toBeNull();
  });
});
