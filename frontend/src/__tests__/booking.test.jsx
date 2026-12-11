import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';

function seedAuth(user = { id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' }) {
  localStorage.setItem('boxoffice_token', 'test-jwt-token');
  localStorage.setItem('boxoffice_user', JSON.stringify(user));
}

function renderAt(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

const futureIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastIso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

describe('Events Dashboard & Booking Flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    seedAuth();
  });

  it('shows a loading indicator and renders upcoming event ticket stubs', async () => {
    let resolveFetch;
    const fetchPromise = new Promise((resolve) => {
      resolveFetch = resolve;
    });

    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(fetchPromise);

    renderAt('/');
    expect(screen.getByRole('status')).toHaveTextContent(/loading/i);

    resolveFetch({
      ok: true,
      status: 200,
      json: async () => ({
        events: [
          {
            id: 'e1',
            eventCode: 'ROCK-2026',
            name: 'Velvet Noise Live',
            venue: 'Town Hall',
            category: 'concert',
            dateTime: futureIso,
            ticketPrice: 45,
            seatsAvailable: 12,
          },
        ],
      }),
    });

    expect(await screen.findByText('Velvet Noise Live')).toBeInTheDocument();
    expect(screen.getByText('ROCK-2026')).toBeInTheDocument();
    expect(screen.getByText(/Town Hall/i)).toBeInTheDocument();
    expect(screen.getByText(/12\s+seats/i)).toBeInTheDocument();
  });

  it('allows selecting ticket quantity and booking an event', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          events: [
            {
              id: 'e1',
              eventCode: 'JAZZ-01',
              name: 'Midnight Brass',
              venue: 'Blue Room',
              category: 'concert',
              dateTime: futureIso,
              ticketPrice: 50,
              seatsAvailable: 10,
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          booking: {
            id: 'b1',
            tickets: 3,
            totalPrice: 150,
            status: 'confirmed',
            event: {
              id: 'e1',
              eventCode: 'JAZZ-01',
              name: 'Midnight Brass',
              seatsAvailable: 7,
            },
          },
        }),
      });

    renderAt('/');
    const stub = await screen.findByRole('article', { name: /Midnight Brass/i });
    const qtyInput = within(stub).getByLabelText(/tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '3');

    await user.click(within(stub).getByRole('button', { name: /book/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    const [bookUrl, bookOptions] = fetchMock.mock.calls[1];
    expect(bookUrl).toMatch(/\/events\/e1\/book$/);
    expect(bookOptions.method).toBe('POST');
    expect(JSON.parse(bookOptions.body)).toEqual({ tickets: 3 });

    expect(await screen.findByText(/7\s+seats/i)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/confirmed|booked/i);
  });

  it('disables the Book button when an event is sold out or has already started', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        events: [
          {
            id: 'e-sold',
            eventCode: 'SOLD-99',
            name: 'Sold Out Indie',
            venue: 'Basement',
            category: 'concert',
            dateTime: futureIso,
            ticketPrice: 30,
            seatsAvailable: 0,
          },
          {
            id: 'e-started',
            eventCode: 'LATE-01',
            name: 'Already Started Show',
            venue: 'Stage B',
            category: 'theatre',
            dateTime: pastIso,
            ticketPrice: 40,
            seatsAvailable: 15,
          },
        ],
      }),
    });

    renderAt('/');

    const soldStub = await screen.findByRole('article', { name: /Sold Out Indie/i });
    expect(within(soldStub).getByRole('button', { name: /sold out/i })).toBeDisabled();

    const startedStub = screen.getByRole('article', { name: /Already Started Show/i });
    expect(within(startedStub).getByRole('button', { name: /started/i })).toBeDisabled();
  });

  it('searches events with filters and renders empty and error states', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: [] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: [] }),
      });

    renderAt('/');
    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event name/i), 'Jazz');
    await user.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() => {
      expect(fetchMock.mock.calls[1][0]).toMatch(/\/events\/search\?name=Jazz/);
    });

    vi.restoreAllMocks();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({ error: 'Box office unavailable' }),
    });

    renderAt('/');
    expect(await screen.findByRole('alert')).toHaveTextContent(/box office unavailable/i);
  });

  it('shows a clear validation error and does not call API when ticket quantity is invalid or exceeds available seats', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        events: [
          {
            id: 'e1',
            eventCode: 'CAP-5',
            name: 'Small Venue Set',
            venue: 'Cellar',
            category: 'concert',
            dateTime: futureIso,
            ticketPrice: 25,
            seatsAvailable: 4,
          },
        ],
      }),
    });

    renderAt('/');
    const stub = await screen.findByRole('article', { name: /Small Venue Set/i });
    const qtyInput = within(stub).getByLabelText(/tickets/i);

    await user.clear(qtyInput);
    await user.type(qtyInput, '6');
    await user.click(within(stub).getByRole('button', { name: /book/i }));

    expect(await within(stub).findByRole('alert')).toHaveTextContent(/between 1 and 4|exceed/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('supports filtering across all 7 event categories including movies, comedy, and workshop', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: [] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: [] }),
      });

    renderAt('/');
    await screen.findByText(/no upcoming events/i);

    const categorySelect = screen.getByLabelText(/category/i);
    for (const cat of ['movies', 'concert', 'comedy', 'theatre', 'sports', 'conference', 'workshop']) {
      expect(within(categorySelect).getByRole('option', { name: new RegExp(cat, 'i') })).toBeInTheDocument();
    }

    await user.selectOptions(categorySelect, 'workshop');
    await user.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() => {
      expect(fetchMock.mock.calls[1][0]).toMatch(/\/events\/search\?category=workshop/);
    });
  });
});
