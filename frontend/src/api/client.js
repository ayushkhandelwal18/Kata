const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');

export const TOKEN_STORAGE_KEY = 'boxoffice_token';
export const USER_STORAGE_KEY = 'boxoffice_user';

export async function apiRequest(path, options = {}) {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message = (data && data.error) || `Request failed with status ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return data;
}

export const authApi = {
  login: (credentials) =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: credentials.email,
        password: credentials.password,
      }),
    }),
  register: (payload) =>
    apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: payload.name,
        email: payload.email,
        password: payload.password,
      }),
    }),
};

export const eventsApi = {
  listUpcoming: () => apiRequest('/events'),
  getById: (id) => apiRequest(`/events/${id}`),
  search: (params) => {
    const query = new URLSearchParams();
    Object.entries(params || {}).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        query.set(key, String(value).trim());
      }
    });
    const qs = query.toString();
    return apiRequest(qs ? `/events/search?${qs}` : '/events/search');
  },
  create: (payload) =>
    apiRequest('/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    apiRequest(`/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  remove: (id) =>
    apiRequest(`/events/${id}`, {
      method: 'DELETE',
    }),
  addSeats: (id, seats) =>
    apiRequest(`/events/${id}/add-seats`, {
      method: 'POST',
      body: JSON.stringify({ seats }),
    }),
  book: (id, tickets) =>
    apiRequest(`/events/${id}/book`, {
      method: 'POST',
      body: JSON.stringify({ tickets }),
    }),
  getBookings: (id) => apiRequest(`/events/${id}/bookings`),
};

export const bookingsApi = {
  listMine: () => apiRequest('/bookings/me'),
  cancel: (id) =>
    apiRequest(`/bookings/${id}/cancel`, {
      method: 'POST',
    }),
};
