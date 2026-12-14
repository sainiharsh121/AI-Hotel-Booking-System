import { GURGAON_HOTELS } from '../data/gurgaonHotels.js';

// Hotel search for the Gurgaon comparison module.
// Matching is plain string work only: no RegExp is ever built from user input.

const MAX_QUERY_LENGTH = 100;

// Lowercase, strip diacritics, map gurugram -> gurgaon and & -> and, turn other
// punctuation into spaces and collapse whitespace.
export function normalize(s) {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/gurugram/g, 'gurgaon')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Edit distance 0..max, or max + 1 when the distance is greater than max.
function editDistance(a, b, max) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const value = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      row[j] = value;
      if (value < rowMin) rowMin = value;
    }
    if (rowMin > max) return max + 1;
    prev = row;
  }
  return prev[b.length];
}

function allowedDistance(token) {
  if (token.length < 4) return 0;
  return token.length <= 6 ? 1 : 2;
}

function tokenMatches(token, haystack, haystackTokens) {
  if (token.length < 4) return haystack.includes(token);
  const max = allowedDistance(token);
  return haystackTokens.some((h) => editDistance(token, h, max) <= max);
}

// Normalized fields are computed once per hotel object.
const indexCache = new WeakMap();

function indexOf(hotel) {
  let entry = indexCache.get(hotel);
  if (!entry) {
    const name = normalize(hotel.hotel_name);
    const location = normalize(hotel.details?.location_hub);
    const haystack = `${name} ${location}`.trim();
    entry = { name, location, haystack, tokens: haystack.split(' ').filter(Boolean) };
    indexCache.set(hotel, entry);
  }
  return entry;
}

// Hotel text is normalized to "gurgaon", so a partially typed "gurugram"
// (guru, gurug, ...) would match nothing. Treat it as the canonical spelling.
function canonicalToken(token) {
  return token.length >= 4 && 'gurugram'.startsWith(token) ? 'gurgaon' : token;
}

// Ranked: name prefix, name substring, location substring, fuzzy.
// An empty or whitespace query returns every hotel in dataset order.
export function searchHotels(query, hotels = GURGAON_HOTELS) {
  const list = Array.isArray(hotels) ? hotels : [];
  const normalized = normalize(typeof query === 'string' ? query.slice(0, MAX_QUERY_LENGTH) : '');
  if (!normalized) return [...list];

  const queryTokens = normalized.split(' ').map(canonicalToken);
  const q = queryTokens.join(' ');
  const ranked = [];

  list.forEach((hotel, order) => {
    const { name, location, haystack, tokens } = indexOf(hotel);
    let tier = -1;
    if (name.startsWith(q)) tier = 0;
    else if (name.includes(q)) tier = 1;
    else if (location.includes(q)) tier = 2;
    else if (queryTokens.every((t) => tokenMatches(t, haystack, tokens))) tier = 3;
    if (tier >= 0) ranked.push({ hotel, tier, order });
  });

  return ranked.sort((a, b) => a.tier - b.tier || a.order - b.order).map((r) => r.hotel);
}
