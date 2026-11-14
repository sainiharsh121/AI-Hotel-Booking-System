// Deterministic stay-request parser and room planner. Pure: no API calls,
// no DOM, no clock. `today` (YYYY-MM-DD) is always a parameter.

import { addDays, toLocalISO } from './dates.js';
import { CATEGORY_ORDER } from './rooms.js';

const MAX_TEXT = 5000;
const MAX_GUESTS = 20;
const MAX_NIGHTS = 60;

const NUMBER_WORDS = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10
};

const NUM = `(\\d{1,3}|${Object.keys(NUMBER_WORDS).join('|')})`;

const NIGHTS_RE = new RegExp(`\\b${NUM}\\s*-?\\s*nights?\\b`, 'i');
const BUDGET_RE = /\b(?:under|below|within)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]{0,12})/i;
const GUEST_RES = [
  new RegExp(`\\b${NUM}\\s*(?:guests?|people|persons?|adults?|pax)\\b`, 'i'),
  new RegExp(`\\bparty of ${NUM}\\b`, 'i'),
  new RegExp(`\\bfor ${NUM}\\b`, 'i')
];

const toInt = (token) => {
  const lower = token.toLowerCase();
  return lower in NUMBER_WORDS ? NUMBER_WORDS[lower] : parseInt(lower, 10);
};

const isIsoDate = (s) => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = addDays(s, 0);
  return !Number.isNaN(d.getTime()) && toLocalISO(d) === s;
};

const emptyRequest = () => ({
  guests: null,
  nights: null,
  startDate: null,
  category: null,
  budgetMax: null,
  wantsBreakfast: false,
  wantsParking: false
});

const findCategory = (text) => {
  let best = null;
  let bestIndex = Infinity;
  for (const category of CATEGORY_ORDER) {
    const match = new RegExp(`\\b${category}\\b`, 'i').exec(text);
    if (match && match.index < bestIndex) {
      best = category;
      bestIndex = match.index;
    }
  }
  return best;
};

export function parseStayRequest(text, today) {
  const req = emptyRequest();
  if (typeof text !== 'string' || text.trim() === '') return req;

  let rest = text.slice(0, MAX_TEXT);

  // Nights first, and remove them so "for two nights" never counts as guests.
  const nightsMatch = NIGHTS_RE.exec(rest);
  if (nightsMatch) {
    const n = toInt(nightsMatch[1]);
    if (n >= 1 && n <= MAX_NIGHTS) req.nights = n;
    rest = rest.replace(NIGHTS_RE, ' ');
  }

  const budgetMatch = BUDGET_RE.exec(rest);
  if (budgetMatch) {
    const amount = parseInt(budgetMatch[1].replace(/,/g, ''), 10);
    if (Number.isFinite(amount) && amount > 0) req.budgetMax = amount;
    rest = rest.replace(BUDGET_RE, ' ');
  }

  for (const re of GUEST_RES) {
    const m = re.exec(rest);
    if (!m) continue;
    const n = toInt(m[1]);
    if (n >= 1 && n <= MAX_GUESTS) {
      req.guests = n;
      break;
    }
  }
  if (req.guests === null && /\bcouple\b/i.test(rest)) req.guests = 2;

  if (isIsoDate(today)) {
    if (/\btomorrow\b/i.test(rest)) {
      req.startDate = toLocalISO(addDays(today, 1));
    } else if (/\bthis weekend\b/i.test(rest)) {
      const dow = addDays(today, 0).getDay();
      req.startDate = toLocalISO(addDays(today, (6 - dow + 7) % 7));
      if (req.nights === null) req.nights = 2;
    } else if (/\b(?:tonight|today)\b/i.test(rest)) {
      req.startDate = today;
    }
  }

  req.category = findCategory(rest);
  req.wantsBreakfast = /\bbreakfast\b/i.test(rest);
  req.wantsParking = /\bparking\b/i.test(rest);
  return req;
}

const describeNoMatch = (category, guests, budgetMax) => {
  const who = `${guests} ${guests === 1 ? 'guest' : 'guests'}`;
  const kind = category ? `${category} room` : 'room';
  const budget = budgetMax ? ` at or under ₹${budgetMax} per night` : '';
  return `No available ${kind} fits ${who}${budget}.`;
};

export function planStay(req, rooms, today) {
  if (!Array.isArray(rooms) || rooms.length === 0) {
    return { ok: false, reason: 'Rooms are not available right now.' };
  }

  const r = req && typeof req === 'object' ? req : {};
  const guests = Number.isInteger(r.guests) && r.guests > 0 ? r.guests : 1;
  const nights = Number.isInteger(r.nights) && r.nights > 0 ? r.nights : 1;
  const startDate = isIsoDate(r.startDate) ? r.startDate : today;
  const category = typeof r.category === 'string' && r.category ? r.category : null;
  const budgetMax =
    typeof r.budgetMax === 'number' && r.budgetMax > 0 ? r.budgetMax : null;

  const fits = (room) =>
    room &&
    room.is_available &&
    Number.isFinite(room.price) &&
    room.capacity >= guests &&
    (!category || room.type === category) &&
    (budgetMax === null || room.price <= budgetMax);

  let best = null;
  for (const room of rooms) {
    if (!fits(room)) continue;
    if (
      best === null ||
      room.price < best.price ||
      (room.price === best.price && room.id < best.id)
    ) {
      best = room;
    }
  }

  if (!best) {
    return { ok: false, reason: describeNoMatch(category, guests, budgetMax) };
  }

  const amenities = Array.isArray(best.amenities) ? best.amenities : [];
  return {
    ok: true,
    room: best,
    startDate,
    endDate: toLocalISO(addDays(startDate, nights)),
    nights,
    guests,
    total: best.price * nights,
    breakfast: amenities.some((a) => /breakfast/i.test(String(a))) ? 'included' : 'not included',
    parking: 'free on-site'
  };
}
