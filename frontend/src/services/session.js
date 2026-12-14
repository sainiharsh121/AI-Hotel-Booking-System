// Holds the signed-in guest and their access token for the lifetime of the browser tab.
// sessionStorage (not localStorage): the token is dropped when the tab closes, and the
// server - not this value - decides who the caller is, so editing it grants nothing.
const KEY = 'rajmahal_session';

export function loadSession() {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.token && parsed.user ? parsed : null;
  } catch {
    return null;
  }
}

export function saveSession(user, token) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ user, token }));
  } catch {
    /* storage unavailable: the session just lasts until reload */
  }
}

export function clearSession() {
  try {
    sessionStorage.removeItem(KEY);
    localStorage.removeItem('rajmahal_user'); // left behind by older versions
  } catch {
    /* ignore */
  }
}

export function getToken() {
  return loadSession()?.token || null;
}

export function authHeaders() {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
