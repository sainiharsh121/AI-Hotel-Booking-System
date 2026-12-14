import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

function fakeStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => void data.set(k, String(v)),
    removeItem: (k) => void data.delete(k),
    _data: data
  };
}

beforeEach(() => {
  globalThis.sessionStorage = fakeStorage();
  globalThis.localStorage = fakeStorage();
});

const { loadSession, saveSession, clearSession, getToken, authHeaders } = await import('../src/services/session.js');

test('save then load round-trips the user and token', () => {
  saveSession({ id: 1, name: 'Asha' }, 'tok-123');
  assert.deepEqual(loadSession(), { user: { id: 1, name: 'Asha' }, token: 'tok-123' });
  assert.equal(getToken(), 'tok-123');
  assert.deepEqual(authHeaders(), { Authorization: 'Bearer tok-123' });
});

test('with no session there is no token and no auth header', () => {
  assert.equal(loadSession(), null);
  assert.equal(getToken(), null);
  assert.deepEqual(authHeaders(), {});
});

test('corrupt JSON is treated as signed out', () => {
  sessionStorage.setItem('rajmahal_session', '{not json');
  assert.equal(loadSession(), null);
});

test('a stored value missing the token or user is ignored (hand-edited storage grants nothing)', () => {
  sessionStorage.setItem('rajmahal_session', JSON.stringify({ user: { id: 1 } }));
  assert.equal(loadSession(), null);
  sessionStorage.setItem('rajmahal_session', JSON.stringify({ token: 'x' }));
  assert.equal(loadSession(), null);
});

test('clearSession removes the session and the legacy localStorage user', () => {
  saveSession({ id: 1 }, 'tok');
  localStorage.setItem('rajmahal_user', '{"id":1}');
  clearSession();
  assert.equal(loadSession(), null);
  assert.equal(localStorage.getItem('rajmahal_user'), null);
});

test('storage that throws never breaks the app', () => {
  const broken = {
    getItem() { throw new Error('denied'); },
    setItem() { throw new Error('denied'); },
    removeItem() { throw new Error('denied'); }
  };
  globalThis.sessionStorage = broken;
  assert.equal(loadSession(), null);
  assert.doesNotThrow(() => saveSession({ id: 1 }, 't'));
  assert.doesNotThrow(() => clearSession());
});
