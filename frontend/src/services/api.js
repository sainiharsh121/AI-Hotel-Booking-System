import { authHeaders, clearSession, getToken } from './session.js';

const API_BASE = '/api';

// Fired when the server rejects our token so the app can sign the guest out.
export const UNAUTHORIZED_EVENT = 'rajmahal:unauthorized';

async function authedFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: { ...(options.headers || {}), ...authHeaders() }
  });
  if (res.status === 401 && getToken()) {
    clearSession();
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }
  return res;
}

export const api = {
  async checkStatus() {
    try {
      const res = await fetch(`${API_BASE}/`);
      return await res.json();
    } catch (err) {
      console.error('API status check failed:', err);
      return { status: 'offline' };
    }
  },

  async getRooms(showAll = true) {
    const res = await fetch(`${API_BASE}/rooms?all=${showAll}`);
    if (!res.ok) {
      throw new Error(`Failed to load rooms: ${res.statusText}`);
    }
    return await res.json();
  },

  async bookRoom(bookingData) {
    const res = await authedFetch(`${API_BASE}/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bookingData)
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Failed to complete booking');
    }
    return data;
  },

  // The server returns only the signed-in guest's bookings.
  async getBookings() {
    if (!getToken()) return [];
    const res = await authedFetch(`${API_BASE}/bookings`);
    if (!res.ok) {
      throw new Error(`Failed to load bookings: ${res.statusText}`);
    }
    return await res.json();
  },

  async cancelBooking(bookingId) {
    const res = await authedFetch(`${API_BASE}/cancel/${bookingId}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Failed to cancel booking');
    }
    return data;
  },

  async register(userData) {
    const res = await fetch(`${API_BASE}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData)
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Registration failed');
    }
    return data;
  },

  async login(credentials) {
    const res = await fetch(`${API_BASE}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials)
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Login failed');
    }
    return data;
  },

  // Returns { reply, suggested_category, source }
  async chat(message, history = []) {
    const res = await fetch(`${API_BASE}/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history, context: {} })
    });
    if (!res.ok) {
      throw new Error(`Chat request failed: ${res.status}`);
    }
    return await res.json();
  }
};
