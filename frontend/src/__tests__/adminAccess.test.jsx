import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';

function seedRole(role) {
  localStorage.setItem('boxoffice_token', `${role}-jwt`);
  localStorage.setItem(
    'boxoffice_user',
    JSON.stringify({
      id: 'u1',
      name: role === 'admin' ? 'Stage Admin' : 'Regular User',
      email: `${role}@example.com`,
      role,
    })
  );
}

function renderRoute(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

const futureIso = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();

describe('Admin Access Control & Searchable Management Table', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('hides Admin navigation and blocks /admin UI for standard users', async () => {
    seedRole('user');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ events: [] }),
    });

    renderRoute('/admin');

    expect(screen.queryByRole('link', { name: /admin/i })).toBeNull();
    expect(await screen.findByRole('alert')).toHaveTextContent(/admin access required/i);
    expect(screen.queryByRole('button', { name: /create event/i })).toBeNull();
  });

  it('renders a searchable admin table and supports create, add seats, and delete errors', async () => {
    const user = userEvent.setup();
    seedRole('admin');

    const initialEvents = [
      {
        id: 'e1',
        eventCode: 'CONF-26',
        name: 'Systems Conf',
        venue: 'BIEC, Bengaluru',
        category: 'conference',
        dateTime: futureIso,
        ticketPrice: 1500,
        seatsAvailable: 40,
      },
      {
        id: 'e3',
        eventCode: 'MOV-26',
        name: 'Monsoon Screening',
        venue: 'Regal, Mumbai',
        category: 'movies',
        dateTime: futureIso,
        ticketPrice: 350,
        seatsAvailable: 100,
      },
    ];

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: initialEvents }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          event: {
            id: 'e2',
            eventCode: 'SYNTH-9',
            name: 'Analog Synth Night',
            venue: 'Warehouse 4, Mumbai',
            category: 'concert',
            dateTime: futureIso,
            ticketPrice: 950,
            seatsAvailable: 80,
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          event: { ...initialEvents[0], seatsAvailable: 65 },
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: async () => ({
          error: 'Cannot delete an event with confirmed upcoming bookings',
        }),
      });

    renderRoute('/admin');

    expect(screen.getByRole('link', { name: /admin/i })).toBeInTheDocument();
    expect(await screen.findByRole('table', { name: /scheduled events/i })).toBeInTheDocument();

    // Filter the admin table using table search
    const tableSearch = screen.getByLabelText(/search admin events/i);
    await user.type(tableSearch, 'Systems');
    expect(screen.getByRole('row', { name: /Systems Conf/i })).toBeInTheDocument();
    expect(screen.queryByRole('row', { name: /Monsoon Screening/i })).toBeNull();
    await user.clear(tableSearch);

    await user.type(screen.getByLabelText(/event code/i), 'SYNTH-9');
    await user.type(screen.getByLabelText(/^event name$/i), 'Analog Synth Night');
    await user.type(screen.getByLabelText(/venue/i), 'Warehouse 4, Mumbai');
    await user.selectOptions(screen.getByLabelText(/^category$/i), 'concert');
    await user.type(screen.getByLabelText(/date & time/i), '2028-08-15T20:00');
    await user.clear(screen.getByLabelText(/ticket price/i));
    await user.type(screen.getByLabelText(/ticket price/i), '950');
    await user.clear(screen.getByLabelText(/seats available/i));
    await user.type(screen.getByLabelText(/seats available/i), '80');

    await user.click(screen.getByRole('button', { name: /create event/i }));
    expect(await screen.findByRole('row', { name: /Analog Synth Night/i })).toBeInTheDocument();

    const row = screen.getByRole('row', { name: /Systems Conf/i });
    const addSeatsInput = within(row).getByLabelText(/add seats/i);
    await user.clear(addSeatsInput);
    await user.type(addSeatsInput, '25');
    await user.click(within(row).getByRole('button', { name: /add seats/i }));

    await waitFor(() => {
      expect(within(row).getByText('65')).toBeInTheDocument();
    });

    await user.click(within(row).getByRole('button', { name: /delete/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/confirmed upcoming bookings/i);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('allows admin users to edit and delete an event', async () => {
    const user = userEvent.setup();
    seedRole('admin');

    const existingEvent = {
      id: 'e10',
      eventCode: 'THEA-10',
      name: 'Winter Play',
      venue: 'Prithvi Theatre, Mumbai',
      category: 'theatre',
      dateTime: futureIso,
      ticketPrice: 600,
      seatsAvailable: 30,
    };

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: [existingEvent] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          event: { ...existingEvent, name: 'Spring Play', ticketPrice: 750 },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ message: 'Event deleted successfully' }),
      });

    renderRoute('/admin');

    const row = await screen.findByRole('row', { name: /Winter Play/i });
    await user.click(within(row).getByRole('button', { name: /edit/i }));

    const nameInput = screen.getByLabelText(/^event name$/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Spring Play');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    const updatedRow = await screen.findByRole('row', { name: /Spring Play/i });
    await user.click(within(updatedRow).getByRole('button', { name: /delete/i }));

    await waitFor(() => {
      expect(screen.queryByRole('row', { name: /Spring Play/i })).toBeNull();
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('shows a validation error instead of throwing if event dateTime is missing on submit', async () => {
    const user = userEvent.setup();
    seedRole('admin');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ events: [] }),
    });

    renderRoute('/admin');
    await screen.findByText(/no upcoming events scheduled/i);

    await user.type(screen.getByLabelText(/event code/i), 'NO-DATE');
    await user.type(screen.getByLabelText(/^event name$/i), 'Missing Date Event');
    await user.type(screen.getByLabelText(/venue/i), 'Hall A, Pune');
    await user.click(screen.getByRole('button', { name: /create event/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/valid date/i);
  });

  it('shows tickets sold in admin table and opens View Bookings panel with loading, summary, and empty states', async () => {
    const user = userEvent.setup();
    seedRole('admin');

    const events = [
      {
        id: 'e1',
        eventCode: 'CON-1',
        name: 'Deccan Rock',
        venue: 'NCPA, Mumbai',
        category: 'concert',
        dateTime: futureIso,
        ticketPrice: 1200,
        seatsAvailable: 15,
        ticketsSold: 5,
      },
      {
        id: 'e2',
        eventCode: 'MOV-2',
        name: 'Silent Film Night',
        venue: 'Nandan, Kolkata',
        category: 'movies',
        dateTime: futureIso,
        ticketPrice: 300,
        seatsAvailable: 40,
        ticketsSold: 0,
      },
    ];

    let resolveBookingsFetch;
    const pendingBookings = new Promise((resolve) => {
      resolveBookingsFetch = resolve;
    });

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events }),
      })
      .mockReturnValueOnce(pendingBookings)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          event: events[1],
          bookings: [],
          totalConfirmedTickets: 0,
          totalRevenue: 0,
        }),
      });

    renderRoute('/admin');

    const firstRow = await screen.findByRole('row', { name: /Deccan Rock/i });
    expect(within(firstRow).getByText('5')).toBeInTheDocument();

    await user.click(within(firstRow).getByRole('button', { name: /view bookings/i }));

    const panel = await screen.findByRole('region', { name: /event bookings/i });
    expect(within(panel).getByRole('status')).toHaveTextContent(/loading/i);

    resolveBookingsFetch({
      ok: true,
      status: 200,
      json: async () => ({
        event: events[0],
        totalConfirmedTickets: 5,
        totalRevenue: 6000,
        bookings: [
          {
            id: 'b1',
            user: { id: 'u1', name: 'Aarav Mehta', email: 'aarav.mehta@example.com' },
            tickets: 3,
            totalPrice: 3600,
            bookedAt: new Date().toISOString(),
            status: 'confirmed',
          },
          {
            id: 'b2',
            user: { id: 'u2', name: 'Priya Nair', email: 'priya.nair@example.com' },
            tickets: 2,
            totalPrice: 2400,
            bookedAt: new Date().toISOString(),
            status: 'confirmed',
          },
        ],
      }),
    });

    expect(await within(panel).findByText('Aarav Mehta')).toBeInTheDocument();
    expect(within(panel).getByText('aarav.mehta@example.com')).toBeInTheDocument();
    expect(within(panel).getByText('Priya Nair')).toBeInTheDocument();
    expect(within(panel).getByTestId('event-bookings-confirmed-tickets')).toHaveTextContent('5');
    expect(within(panel).getByTestId('event-bookings-revenue')).toHaveTextContent(/6,000\.00/);

    const secondRow = screen.getByRole('row', { name: /Silent Film Night/i });
    await user.click(within(secondRow).getByRole('button', { name: /view bookings/i }));

    expect(await within(panel).findByText(/no bookings for this event yet/i)).toBeInTheDocument();
  });
});
