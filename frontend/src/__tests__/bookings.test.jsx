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
    JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' })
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

describe('My Bookings & Cancellation Flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    seedAuth();
  });

  it('shows Cancel only on confirmed upcoming bookings and updates state on cancel', async () => {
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
              totalPrice: 120,
              bookedAt: new Date().toISOString(),
              status: 'confirmed',
              event: {
                id: 'e1',
                eventCode: 'OPERA-1',
                name: 'Autumn Opera',
                venue: 'Lyric Hall',
                dateTime: futureIso,
              },
            },
            {
              id: 'b-cancelled',
              tickets: 1,
              totalPrice: 40,
              bookedAt: new Date().toISOString(),
              status: 'cancelled',
              event: {
                id: 'e2',
                eventCode: 'FOLK-2',
                name: 'Folk Acoustic',
                venue: 'Cellar',
                dateTime: futureIso,
              },
            },
            {
              id: 'b-past',
              tickets: 3,
              totalPrice: 90,
              bookedAt: pastIso,
              status: 'confirmed',
              event: {
                id: 'e3',
                eventCode: 'PAST-3',
                name: 'Last Month Show',
                venue: 'Main Room',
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
            totalPrice: 120,
            bookedAt: new Date().toISOString(),
            status: 'cancelled',
            event: {
              id: 'e1',
              eventCode: 'OPERA-1',
              name: 'Autumn Opera',
              venue: 'Lyric Hall',
              dateTime: futureIso,
            },
          },
        }),
      });

    renderBookings();

    const upcomingCard = await screen.findByRole('article', { name: /Autumn Opera/i });
    const cancelledCard = screen.getByRole('article', { name: /Folk Acoustic/i });
    const pastCard = screen.getByRole('article', { name: /Last Month Show/i });

    const cancelBtn = within(upcomingCard).getByRole('button', { name: /cancel booking/i });
    expect(cancelBtn).toBeEnabled();
    expect(within(cancelledCard).queryByRole('button', { name: /cancel booking/i })).toBeNull();
    expect(within(pastCard).queryByRole('button', { name: /cancel booking/i })).toBeNull();

    await user.click(cancelBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/bookings\/b-upcoming\/cancel$/);
    expect(fetchMock.mock.calls[1][1].method).toBe('POST');

    expect(await within(upcomingCard).findByText(/cancelled/i)).toBeInTheDocument();
    expect(within(upcomingCard).queryByRole('button', { name: /cancel booking/i })).toBeNull();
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
