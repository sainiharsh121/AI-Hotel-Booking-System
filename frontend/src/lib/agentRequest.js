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

// Guest patterns are applied in this order. Each match is counted once and
// removed from the text, so "party of 4 adults" is not counted twice. Children
// and infants count because the room must hold them. "for N" is only a
// fallback when nothing more specific matched.
const NUM_OR_A = `(\\d{1,3}|an?|${Object.keys(NUMBER_WORDS).join('|')})`;
const PARTNER = 'wife|husband|partner|girlfriend|boyfriend|spouse';
const GUEST_COUNT_RES = [
  new RegExp(`\\b(?:party|family|group) of ${NUM}\\b`, 'gi'),
  new RegExp(`\\bwe(?:'re| are) ${NUM}\\b`, 'gi'),
  new RegExp(`\\b${NUM} of us\\b`, 'gi'),
  new RegExp(
    `\\b${NUM_OR_A}\\s*(?:guests?|people|persons?|adults?|pax|kids?|children|child|infants?|toddlers?)\\b`,
    'gi'
  )
];
const PAIR_RES = [
  new RegExp(`\\b(?:me|i) and my (?:${PARTNER})\\b`, 'gi'),
  new RegExp(`\\bmy (?:${PARTNER}) and (?:me|i)\\b`, 'gi')
];
const FOR_RE = new RegExp(`\\bfor ${NUM}\\b`, 'gi');

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const WEEKDAY_RE = new RegExp(`\\b(${WEEKDAYS.join('|')})\\b`, 'i');

const toInt = (token) => {
  const lower = token.toLowerCase();
  if (lower === 'a' || lower === 'an') return 1;
  return lower in NUMBER_WORDS ? NUMBER_WORDS[lower] : parseInt(lower, 10);
};

// Sum every guest mention in `text`. Returns null when none were found or the
// total is outside 1..MAX_GUESTS.
const countGuests = (text) => {
  let rest = text;
  let total = 0;
  let found = false;
  const take = (re, value) => {
    rest = rest.replace(re, (...args) => {
      found = true;
      total += value(args);
      return ' ';
    });
  };
  for (const re of GUEST_COUNT_RES) take(re, (a) => toInt(a[1]));
  for (const re of PAIR_RES) take(re, () => 2);
  if (!found) take(/\bcouple\b/gi, () => 2);
  if (!found) take(FOR_RE, (a) => toInt(a[1]));
  if (!found) return null;
  return total >= 1 && total <= MAX_GUESTS ? total : null;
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

  req.guests = countGuests(rest);

  if (isIsoDate(today)) {
    if (/\btomorrow\b/i.test(rest)) {
      req.startDate = toLocalISO(addDays(today, 1));
    } else if (/\b(?:this|next) weekend\b/i.test(rest)) {
      const dow = addDays(today, 0).getDay();
      const toSaturday = (6 - dow + 7) % 7;
      const extra = /\bnext weekend\b/i.test(rest) ? 7 : 0;
      req.startDate = toLocalISO(addDays(today, toSaturday + extra));
      if (req.nights === null) req.nights = 2;
    } else if (WEEKDAY_RE.test(rest)) {
      // "friday", "this friday", "next friday", "on friday": the next such
      // weekday on or after today (the same weekday as today means today).
      const target = WEEKDAYS.indexOf(WEEKDAY_RE.exec(rest)[1].toLowerCase());
      const dow = addDays(today, 0).getDay();
      req.startDate = toLocalISO(addDays(today, (target - dow + 7) % 7));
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
  if (!isIsoDate(today)) {
    return { ok: false, reason: 'The current date is not available, so the stay cannot be planned.' };
  }

  const r = req && typeof req === 'object' ? req : {};
  const assumptions = [];

  if (Number.isInteger(r.nights) && r.nights > MAX_NIGHTS) {
    return { ok: false, reason: `Stays longer than ${MAX_NIGHTS} nights cannot be booked here.` };
  }

  let startDate = today;
  if (isIsoDate(r.startDate)) startDate = r.startDate;
  else assumptions.push('Dates were not given, so this starts today.');

  let guests = 1;
  if (Number.isInteger(r.guests) && r.guests > 0) guests = r.guests;
  else assumptions.push('Number of guests was not given, so this assumes 1 guest.');

  let nights = 1;
  if (Number.isInteger(r.nights) && r.nights > 0) nights = r.nights;
  else assumptions.push('Length of stay was not given, so this is 1 night.');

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
    parking: 'free on-site',
    assumptions
  };
}
