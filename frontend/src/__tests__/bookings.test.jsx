import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';

function seedAuth() {
  localStorage.setItem('boxoffice_token', 'user-jwt');
  localStorage.setItem(
    'boxoffice_user',
    JSON.stringify({ id: 'u1', name: 'Priya', email: 'priya@example.com', role: 'user' })
  );
}

function renderBookings() {
  return render(
    <MemoryRouter initialEntries={['/bookings']}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

const futureIso = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
const pastIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

describe('My Bookings Split Sections & Cancellation Flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    seedAuth();
  });

  it('splits bookings into Upcoming, Past, and Cancelled sections and moves cancelled booking', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          bookings: [
            {
              id: 'b-upcoming',
              tickets: 2,
              totalPrice: 1200,
              bookedAt: new Date().toISOString(),
              status: 'confirmed',
              event: {
                id: 'e1',
                eventCode: 'OPERA-1',
                name: 'Autumn Opera',
                venue: 'NCPA, Mumbai',
                dateTime: futureIso,
              },
            },
            {
              id: 'b-cancelled',
              tickets: 1,
              totalPrice: 400,
              bookedAt: new Date().toISOString(),
              status: 'cancelled',
              event: {
                id: 'e2',
                eventCode: 'FOLK-2',
                name: 'Folk Acoustic',
                venue: 'Ranga Shankara, Bengaluru',
                dateTime: futureIso,
              },
            },
            {
              id: 'b-past',
              tickets: 3,
              totalPrice: 900,
              bookedAt: pastIso,
              status: 'confirmed',
              event: {
                id: 'e3',
                eventCode: 'PAST-3',
                name: 'Last Month Show',
                venue: 'Kamani Auditorium, New Delhi',
                dateTime: pastIso,
              },
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          booking: {
            id: 'b-upcoming',
            tickets: 2,
            totalPrice: 1200,
            bookedAt: new Date().toISOString(),
            status: 'cancelled',
            event: {
              id: 'e1',
              eventCode: 'OPERA-1',
              name: 'Autumn Opera',
              venue: 'NCPA, Mumbai',
              dateTime: futureIso,
            },
          },
        }),
      });

    renderBookings();

    expect(screen.getByText(/User Ledger \/\/ Reservations/i)).toBeInTheDocument();
    expect(screen.queryByText(/patron/i)).toBeNull();

    const upcomingSection = await screen.findByRole('region', { name: /upcoming bookings/i });
    const pastSection = screen.getByRole('region', { name: /past bookings/i });
    const cancelledSection = screen.getByRole('region', { name: /cancelled bookings/i });

    expect(within(upcomingSection).getByText('Autumn Opera')).toBeInTheDocument();
    expect(within(pastSection).getByText('Last Month Show')).toBeInTheDocument();
    expect(within(cancelledSection).getByText('Folk Acoustic')).toBeInTheDocument();

    const cancelBtn = within(upcomingSection).getByRole('button', { name: /cancel booking/i });
    expect(within(pastSection).queryByRole('button', { name: /cancel booking/i })).toBeNull();
    expect(within(cancelledSection).queryByRole('button', { name: /cancel booking/i })).toBeNull();

    await user.click(cancelBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/bookings\/b-upcoming\/cancel$/);

    await waitFor(() => {
      expect(within(upcomingSection).queryByText('Autumn Opera')).toBeNull();
      expect(within(cancelledSection).getByText('Autumn Opera')).toBeInTheDocument();
    });
  });

  it('renders empty state when user has no bookings', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ bookings: [] }),
    });

    renderBookings();
    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
  });
});
