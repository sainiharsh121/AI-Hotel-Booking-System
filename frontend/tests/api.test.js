import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

function fakeStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => void data.set(k, String(v)),
    removeItem: (k) => void data.delete(k)
  };
}

let calls;
let events;
let nextResponse;

beforeEach(() => {
  globalThis.sessionStorage = fakeStorage();
  globalThis.localStorage = fakeStorage();
  calls = [];
  events = [];
  nextResponse = { status: 200, body: [] };
  globalThis.window = { dispatchEvent: (e) => void events.push(e.type) };
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url, options });
    const { status, body } = nextResponse;
    return {
      ok: status >= 200 && status < 300,
      status,
      statusText: String(status),
      json: async () => body
    };
  };
});

const { api, UNAUTHORIZED_EVENT } = await import('../src/services/api.js');
const { saveSession, loadSession } = await import('../src/services/session.js');

test('getBookings without a token returns [] and never calls the server', async () => {
  assert.deepEqual(await api.getBookings(), []);
  assert.equal(calls.length, 0);
});

test('getBookings sends the bearer token', async () => {
  saveSession({ id: 1 }, 'tok-abc');
  nextResponse = { status: 200, body: [{ id: 9 }] };
  assert.deepEqual(await api.getBookings(), [{ id: 9 }]);
  assert.equal(calls[0].url, '/api/bookings');
  assert.equal(calls[0].options.headers.Authorization, 'Bearer tok-abc');
});

test('a 401 clears the session and fires the unauthorized event', async () => {
  saveSession({ id: 1 }, 'expired');
  nextResponse = { status: 401, body: { message: 'Session expired' } };
  await assert.rejects(() => api.getBookings());
  assert.equal(loadSession(), null);
  assert.deepEqual(events, [UNAUTHORIZED_EVENT]);
});

test('a 401 while signed out (e.g. wrong password) does not fire the event', async () => {
  nextResponse = { status: 401, body: { message: 'Invalid credentials' } };
  await assert.rejects(() => api.login({ email: 'a@b.co', password: 'x' }), /Invalid credentials/);
  assert.deepEqual(events, []);
});

test('cancelBooking uses DELETE with the token and surfaces the server message', async () => {
  saveSession({ id: 1 }, 'tok');
  nextResponse = { status: 409, body: { message: 'Stay already started' } };
  await assert.rejects(() => api.cancelBooking(5), /Stay already started/);
  assert.equal(calls[0].url, '/api/cancel/5');
  assert.equal(calls[0].options.method, 'DELETE');
  assert.equal(calls[0].options.headers.Authorization, 'Bearer tok');
});

test('bookRoom posts JSON with the bearer token', async () => {
  saveSession({ id: 1 }, 'tok');
  nextResponse = { status: 201, body: { id: 1 } };
  await api.bookRoom({ room_id: 101, start_date: '2030-01-01', end_date: '2030-01-02' });
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.headers['Content-Type'], 'application/json');
  assert.equal(calls[0].options.headers.Authorization, 'Bearer tok');
});
