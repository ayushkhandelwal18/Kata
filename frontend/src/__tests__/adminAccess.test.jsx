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
      name: role === 'admin' ? 'Box Admin' : 'Regular User',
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

describe('Admin Access Control & Management UI', () => {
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

  it('allows admin users to create, add seats, and see delete errors', async () => {
    const user = userEvent.setup();
    seedRole('admin');

    const initialEvent = {
      id: 'e1',
      eventCode: 'CONF-26',
      name: 'Systems Conf',
      venue: 'Main Auditorium',
      category: 'conference',
      dateTime: futureIso,
      ticketPrice: 150,
      seatsAvailable: 40,
    };

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: [initialEvent] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          event: {
            id: 'e2',
            eventCode: 'SYNTH-9',
            name: 'Analog Synth Night',
            venue: 'Warehouse 4',
            category: 'concert',
            dateTime: futureIso,
            ticketPrice: 35,
            seatsAvailable: 80,
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          event: { ...initialEvent, seatsAvailable: 65 },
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
    const row = await screen.findByRole('article', { name: /Systems Conf/i });

    await user.type(screen.getByLabelText(/event code/i), 'SYNTH-9');
    await user.type(screen.getByLabelText(/^event name$/i), 'Analog Synth Night');
    await user.type(screen.getByLabelText(/venue/i), 'Warehouse 4');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/date & time/i), '2028-08-15T20:00');
    await user.clear(screen.getByLabelText(/ticket price/i));
    await user.type(screen.getByLabelText(/ticket price/i), '35');
    await user.clear(screen.getByLabelText(/seats available/i));
    await user.type(screen.getByLabelText(/seats available/i), '80');

    await user.click(screen.getByRole('button', { name: /create event/i }));

    expect(await screen.findByText('Analog Synth Night')).toBeInTheDocument();

    const addSeatsInput = within(row).getByLabelText(/add seats/i);
    await user.clear(addSeatsInput);
    await user.type(addSeatsInput, '25');
    await user.click(within(row).getByRole('button', { name: /add seats/i }));

    await waitFor(() => {
      expect(within(row).getByText(/65\s+seats/i)).toBeInTheDocument();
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
      venue: 'Globe Stage',
      category: 'theatre',
      dateTime: futureIso,
      ticketPrice: 60,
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
          event: { ...existingEvent, name: 'Spring Play', ticketPrice: 75 },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ message: 'Event deleted successfully' }),
      });

    renderRoute('/admin');

    const card = await screen.findByRole('article', { name: /Winter Play/i });
    await user.click(within(card).getByRole('button', { name: /edit/i }));

    const nameInput = screen.getByLabelText(/^event name$/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Spring Play');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    const updatedCard = await screen.findByRole('article', { name: /Spring Play/i });
    await user.click(within(updatedCard).getByRole('button', { name: /delete/i }));

    await waitFor(() => {
      expect(screen.queryByRole('article', { name: /Spring Play/i })).toBeNull();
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
    await user.type(screen.getByLabelText(/venue/i), 'Hall A');
    await user.click(screen.getByRole('button', { name: /create event/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/valid date/i);
  });
});
