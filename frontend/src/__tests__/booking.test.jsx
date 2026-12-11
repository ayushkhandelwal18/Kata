import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';

function seedAuth(user = { id: 'u1', name: 'Aarav', email: 'aarav@example.com', role: 'user' }) {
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

describe('Events Discovery, Category Rows & Event Detail Booking Flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    seedAuth();
  });

  it('shows loading state and renders featured banner, category rows, poster art, and seat labels', async () => {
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
            eventCode: 'CON-2026',
            name: 'Velvet Noise Live',
            venue: 'NCPA Theatre, Mumbai',
            category: 'concert',
            dateTime: futureIso,
            ticketPrice: 1200,
            seatsAvailable: 3,
          },
          {
            id: 'e2',
            eventCode: 'MOV-99',
            name: 'Monsoon Express',
            venue: 'Regal Cinema, Mumbai',
            category: 'movies',
            dateTime: futureIso,
            ticketPrice: 350,
            seatsAvailable: 0,
          },
        ],
      }),
    });

    expect(await screen.findByRole('region', { name: /featured/i })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /concert/i })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /movies/i })).toBeInTheDocument();

    const concertSection = screen.getByRole('region', { name: /concert/i });
    expect(within(concertSection).getByText('Velvet Noise Live')).toBeInTheDocument();
    expect(within(concertSection).getByText('CON-2026')).toBeInTheDocument();
    expect(within(concertSection).getByText(/few seats left/i)).toBeInTheDocument();
    expect(within(concertSection).getByTestId('poster-art-concert')).toBeInTheDocument();

    const moviesSection = screen.getByRole('region', { name: /movies/i });
    expect(within(moviesSection).getAllByText(/sold out/i).length).toBeGreaterThanOrEqual(1);
    expect(within(moviesSection).getByTestId('poster-art-movies')).toBeInTheDocument();
  });

  it('supports top bar city selector, top bar search, and category chips', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ events: [] }),
      });

    renderAt('/');
    await screen.findByText(/no upcoming events/i);

    const citySelect = screen.getByLabelText(/select city/i);
    await user.selectOptions(citySelect, 'Mumbai');

    await waitFor(() => {
      expect(fetchMock.mock.calls.at(-1)[0]).toMatch(/\/events\/search\?.*venue=Mumbai/);
    });

    await user.click(screen.getByRole('button', { name: /^comedy$/i }));

    await waitFor(() => {
      expect(fetchMock.mock.calls.at(-1)[0]).toMatch(/\/events\/search\?.*category=comedy/);
    });

    const topSearch = screen.getByLabelText(/search shows/i);
    await user.type(topSearch, 'Raga');
    await user.click(screen.getByRole('button', { name: /^find shows$/i }));

    await waitFor(() => {
      expect(fetchMock.mock.calls.at(-1)[0]).toMatch(/\/events\/search\?.*name=Raga/);
    });
  });

  it('supports filtering across all 7 event categories and shows error alerts', async () => {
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

    const categorySelect = screen.getByLabelText(/^category$/i);
    for (const cat of ['movies', 'concert', 'comedy', 'theatre', 'sports', 'conference', 'workshop']) {
      expect(within(categorySelect).getByRole('option', { name: new RegExp(cat, 'i') })).toBeInTheDocument();
    }

    await user.selectOptions(categorySelect, 'workshop');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(fetchMock.mock.calls[1][0]).toMatch(/\/events\/search\?category=workshop/);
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

  it('renders event detail sticky booking panel with live INR total and books tickets', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          event: {
            id: 'e1',
            eventCode: 'JAZZ-01',
            name: 'Midnight Brass',
            venue: 'Blue Room, Bengaluru',
            category: 'concert',
            dateTime: futureIso,
            ticketPrice: 500,
            seatsAvailable: 4,
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          booking: {
            id: 'b1',
            tickets: 3,
            totalPrice: 1500,
            status: 'confirmed',
            event: {
              id: 'e1',
              eventCode: 'JAZZ-01',
              name: 'Midnight Brass',
              seatsAvailable: 1,
            },
          },
        }),
      });

    renderAt('/events/e1');

    expect(await screen.findByRole('heading', { name: /Midnight Brass/i })).toBeInTheDocument();
    expect(screen.getByText(/few seats left/i)).toBeInTheDocument();

    const bookingPanel = screen.getByRole('complementary', { name: /booking summary/i });
    const qtyInput = within(bookingPanel).getByLabelText(/^tickets$/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '3');

    expect(within(bookingPanel).getByTestId('booking-total')).toHaveTextContent(/1,500\.00/);

    await user.click(within(bookingPanel).getByRole('button', { name: /book tickets/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/events\/e1\/book$/);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ tickets: 3 });

    expect(await screen.findByRole('status')).toHaveTextContent(/booking confirmed/i);
    expect(screen.getByText(/1\s+seat/i)).toBeInTheDocument();
  });

  it('disables booking on detail page when sold out', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        event: {
          id: 'e-sold',
          eventCode: 'SOLD-99',
          name: 'Sold Out Indie',
          venue: 'Basement, Pune',
          category: 'concert',
          dateTime: futureIso,
          ticketPrice: 300,
          seatsAvailable: 0,
        },
      }),
    });

    renderAt('/events/e-sold');
    expect(await screen.findByRole('button', { name: /sold out/i })).toBeDisabled();
  });

  it('disables booking on detail page when event has already started', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        event: {
          id: 'e-past',
          eventCode: 'LATE-01',
          name: 'Already Started Show',
          venue: 'Stage B, Delhi',
          category: 'theatre',
          dateTime: pastIso,
          ticketPrice: 400,
          seatsAvailable: 10,
        },
      }),
    });

    renderAt('/events/e-past');
    expect(await screen.findByRole('button', { name: /event started/i })).toBeDisabled();
  });

  it('validates invalid ticket quantity on detail page without calling API', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        event: {
          id: 'e-cap',
          eventCode: 'CAP-4',
          name: 'Small Room Set',
          venue: 'Cellar, Kochi',
          category: 'comedy',
          dateTime: futureIso,
          ticketPrice: 250,
          seatsAvailable: 4,
        },
      }),
    });

    renderAt('/events/e-cap');
    const panel = await screen.findByRole('complementary', { name: /booking summary/i });
    const qtyInput = within(panel).getByLabelText(/^tickets$/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '6');
    await user.click(within(panel).getByRole('button', { name: /book tickets/i }));

    expect(await within(panel).findByRole('alert')).toHaveTextContent(/between 1 and 4/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('allows logged-in admin users to book tickets on the event detail page', async () => {
    const user = userEvent.setup();
    seedAuth({ id: 'a1', name: 'Stage Admin', email: 'admin@example.com', role: 'admin' });

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          event: {
            id: 'e-adm',
            eventCode: 'ADM-1',
            name: 'Admin Booking Test Show',
            venue: 'Prithvi Theatre, Mumbai',
            category: 'theatre',
            dateTime: futureIso,
            ticketPrice: 600,
            seatsAvailable: 12,
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          booking: {
            id: 'b-adm',
            tickets: 2,
            totalPrice: 1200,
            status: 'confirmed',
            event: {
              id: 'e-adm',
              eventCode: 'ADM-1',
              name: 'Admin Booking Test Show',
              seatsAvailable: 10,
            },
          },
        }),
      });

    renderAt('/events/e-adm');
    const panel = await screen.findByRole('complementary', { name: /booking summary/i });
    const qtyInput = within(panel).getByLabelText(/^tickets$/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '2');
    await user.click(within(panel).getByRole('button', { name: /book tickets/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/booking confirmed/i);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
