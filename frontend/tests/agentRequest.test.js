import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStayRequest, planStay } from '../src/lib/agentRequest.js';

const TODAY = '2026-11-14'; // a Saturday

const room = (over = {}) => ({
  id: 1,
  type: 'Double',
  price: 2000,
  is_available: true,
  capacity: 2,
  amenities: [],
  ...over
});

const EMPTY = {
  guests: null,
  nights: null,
  startDate: null,
  category: null,
  budgetMax: null,
  wantsBreakfast: false,
  wantsParking: false
};

// ---- parseStayRequest ----

test('parses the full weekend example', () => {
  const r = parseStayRequest(
    'Need a deluxe room for 2 guests this weekend with breakfast and parking',
    TODAY
  );
  assert.deepEqual(r, {
    guests: 2,
    nights: 2,
    startDate: '2026-11-14',
    category: 'Deluxe',
    budgetMax: null,
    wantsBreakfast: true,
    wantsParking: true
  });
});

test('number of nights is never read as guests', () => {
  const r = parseStayRequest('2 nights for 3 guests', TODAY);
  assert.equal(r.nights, 2);
  assert.equal(r.guests, 3);
});

test('"for two nights" is nights, guests stay null', () => {
  const r = parseStayRequest('for two nights', TODAY);
  assert.equal(r.nights, 2);
  assert.equal(r.guests, null);
});

test('party of N, for <word>, couple', () => {
  assert.equal(parseStayRequest('party of 4', TODAY).guests, 4);
  assert.equal(parseStayRequest('party of four', TODAY).guests, 4);
  assert.equal(parseStayRequest('for two', TODAY).guests, 2);
  assert.equal(parseStayRequest('a couple', TODAY).guests, 2);
  assert.equal(parseStayRequest('3 people', TODAY).guests, 3);
  assert.equal(parseStayRequest('5 adults', TODAY).guests, 5);
});

test('guest count of 0 or above 20 is treated as not given', () => {
  assert.equal(parseStayRequest('0 guests', TODAY).guests, null);
  assert.equal(parseStayRequest('21 guests', TODAY).guests, null);
  assert.equal(parseStayRequest('20 guests', TODAY).guests, 20);
});

test('relative dates', () => {
  assert.equal(parseStayRequest('tomorrow', TODAY).startDate, '2026-11-15');
  assert.equal(parseStayRequest('tonight', TODAY).startDate, '2026-11-14');
  assert.equal(parseStayRequest('today', TODAY).startDate, '2026-11-14');
});

test('this weekend picks the next Saturday on or after today', () => {
  assert.equal(parseStayRequest('this weekend', '2026-11-14').startDate, '2026-11-14');
  assert.equal(parseStayRequest('this weekend', '2026-11-11').startDate, '2026-11-14');
  assert.equal(parseStayRequest('this weekend', '2026-11-15').startDate, '2026-11-21');
  assert.equal(parseStayRequest('this weekend', TODAY).nights, 2);
});

test('this weekend respects stated nights', () => {
  const r = parseStayRequest('this weekend for 3 nights', TODAY);
  assert.equal(r.nights, 3);
  assert.equal(r.startDate, '2026-11-14');
});

test('singular night', () => {
  assert.equal(parseStayRequest('1 night', TODAY).nights, 1);
});

test('budget formats', () => {
  assert.equal(parseStayRequest('under 3000', TODAY).budgetMax, 3000);
  assert.equal(parseStayRequest('below 3,000', TODAY).budgetMax, 3000);
  assert.equal(parseStayRequest('within ₹3000', TODAY).budgetMax, 3000);
  assert.equal(parseStayRequest('under rs 3000', TODAY).budgetMax, 3000);
  assert.equal(parseStayRequest('under Rs. 4,500', TODAY).budgetMax, 4500);
});

test('category is a case-insensitive whole word, first one wins', () => {
  assert.equal(parseStayRequest('SUITE please', TODAY).category, 'Suite');
  assert.equal(parseStayRequest('a family or single room', TODAY).category, 'Family');
  assert.equal(parseStayRequest('doubled up', TODAY).category, null);
});

test('empty string and odd input give all null/false', () => {
  assert.deepEqual(parseStayRequest('', TODAY), EMPTY);
  assert.deepEqual(parseStayRequest(null, TODAY), EMPTY);
  assert.deepEqual(parseStayRequest(undefined, TODAY), EMPTY);
  assert.deepEqual(parseStayRequest(42, TODAY), EMPTY);
  assert.deepEqual(parseStayRequest({}, TODAY), EMPTY);
});

test('huge text does not throw', () => {
  const r = parseStayRequest('a'.repeat(200000) + ' 2 guests', TODAY);
  assert.equal(typeof r, 'object');
});

// ---- planStay ----

test('picks the cheapest fitting room', () => {
  const rooms = [
    room({ id: 1, price: 3000 }),
    room({ id: 2, price: 1500 }),
    room({ id: 3, price: 2000 })
  ];
  const plan = planStay({ ...EMPTY, guests: 2 }, rooms, TODAY);
  assert.equal(plan.ok, true);
  assert.equal(plan.room.id, 2);
  assert.equal(plan.total, 1500);
  assert.equal(plan.nights, 1);
  assert.equal(plan.guests, 2);
  assert.equal(plan.startDate, TODAY);
  assert.equal(plan.endDate, '2026-11-15');
  assert.equal(plan.parking, 'free on-site');
});

test('skips unavailable rooms and rooms that are too small', () => {
  const rooms = [
    room({ id: 1, price: 500, is_available: false }),
    room({ id: 2, price: 600, capacity: 1 }),
    room({ id: 3, price: 900, capacity: 3 })
  ];
  const plan = planStay({ ...EMPTY, guests: 2 }, rooms, TODAY);
  assert.equal(plan.ok, true);
  assert.equal(plan.room.id, 3);
});

test('ties go to the lowest id', () => {
  const rooms = [room({ id: 9, price: 1000 }), room({ id: 4, price: 1000 })];
  assert.equal(planStay(EMPTY, rooms, TODAY).room.id, 4);
});

test('matches category and budget when given', () => {
  const rooms = [
    room({ id: 1, type: 'Single', price: 800 }),
    room({ id: 2, type: 'Suite', price: 5000 }),
    room({ id: 3, type: 'Suite', price: 3500 })
  ];
  const plan = planStay({ ...EMPTY, category: 'Suite', budgetMax: 4000 }, rooms, TODAY);
  assert.equal(plan.room.id, 3);
  const none = planStay({ ...EMPTY, category: 'Suite', budgetMax: 3000 }, rooms, TODAY);
  assert.equal(none.ok, false);
  assert.match(none.reason, /3000/);
});

test('total is price times nights', () => {
  const plan = planStay({ ...EMPTY, nights: 3 }, [room({ price: 1200 })], TODAY);
  assert.equal(plan.total, 3600);
  assert.equal(plan.nights, 3);
});

test('endDate is start plus nights across a month boundary', () => {
  const plan = planStay(
    { ...EMPTY, nights: 3, startDate: '2026-11-29' },
    [room()],
    TODAY
  );
  assert.equal(plan.startDate, '2026-11-29');
  assert.equal(plan.endDate, '2026-12-02');
});

test('breakfast is included only when an amenity mentions it', () => {
  const withB = planStay(EMPTY, [room({ amenities: ['WiFi', 'Complimentary Breakfast'] })], TODAY);
  assert.equal(withB.breakfast, 'included');
  const family = planStay(EMPTY, [room({ amenities: ['Free Breakfast'] })], TODAY);
  assert.equal(family.breakfast, 'included');
  const without = planStay(EMPTY, [room({ amenities: ['WiFi'] })], TODAY);
  assert.equal(without.breakfast, 'not included');
  const missing = planStay(EMPTY, [room({ amenities: undefined })], TODAY);
  assert.equal(missing.breakfast, 'not included');
});

test('reason names the category and guest count when nothing fits', () => {
  const rooms = [room({ id: 1, type: 'Suite', capacity: 2 })];
  const plan = planStay({ ...EMPTY, category: 'Suite', guests: 6 }, rooms, TODAY);
  assert.equal(plan.ok, false);
  assert.match(plan.reason, /Suite/);
  assert.match(plan.reason, /6/);
});

test('reason names the budget when only the budget fails', () => {
  const plan = planStay({ ...EMPTY, budgetMax: 500 }, [room({ price: 2000 })], TODAY);
  assert.equal(plan.ok, false);
  assert.match(plan.reason, /500/);
});

test('empty or non-array rooms give a not-available reason', () => {
  for (const rooms of [[], null, undefined, 'x', {}]) {
    const plan = planStay(EMPTY, rooms, TODAY);
    assert.equal(plan.ok, false);
    assert.match(plan.reason, /not available right now/i);
  }
});

test('planStay does not throw on odd requests', () => {
  assert.equal(planStay(null, [room()], TODAY).ok, true);
  assert.equal(planStay(undefined, [room()], TODAY).ok, true);
});

test('end to end: parse then plan', () => {
  const req = parseStayRequest('deluxe for 2 guests this weekend with breakfast', TODAY);
  const plan = planStay(req, [room({ id: 7, type: 'Deluxe', price: 4000 })], TODAY);
  assert.equal(plan.ok, true);
  assert.equal(plan.nights, 2);
  assert.equal(plan.total, 8000);
  assert.equal(plan.startDate, '2026-11-14');
  assert.equal(plan.endDate, '2026-11-16');
});

// ---- fix round 1: guest counting ----

test('children and infants count toward guests and counts are summed', () => {
  assert.equal(parseStayRequest('3 adults 2 kids', TODAY).guests, 5);
  assert.equal(parseStayRequest('for 2 adults and 2 children', TODAY).guests, 4);
  assert.equal(parseStayRequest('2 adults, 1 child', TODAY).guests, 3);
  assert.equal(parseStayRequest('2 adults and an infant', TODAY).guests, 3);
});

test('family of N, we are N, N of us, I have N kids', () => {
  assert.equal(parseStayRequest('family of 4 tomorrow', TODAY).guests, 4);
  assert.equal(parseStayRequest('we are 4', TODAY).guests, 4);
  assert.equal(parseStayRequest('we are four', TODAY).guests, 4);
  assert.equal(parseStayRequest('3 of us', TODAY).guests, 3);
  assert.equal(parseStayRequest('I have 2 kids', TODAY).guests, 2);
});

test('me and my wife and similar mean 2', () => {
  assert.equal(parseStayRequest('a room for me and my wife', TODAY).guests, 2);
  assert.equal(parseStayRequest('my husband and I', TODAY).guests, 2);
  assert.equal(parseStayRequest('me and my partner with 2 kids', TODAY).guests, 4);
});

test('nights are still never guests after the guest changes', () => {
  const r = parseStayRequest('2 nights for 3 guests and 1 child', TODAY);
  assert.equal(r.nights, 2);
  assert.equal(r.guests, 4);
  assert.equal(parseStayRequest('for 2 nights', TODAY).guests, null);
});

test('summed guest total above 20 is treated as not given', () => {
  assert.equal(parseStayRequest('15 adults 6 kids', TODAY).guests, null);
});

// ---- fix round 1: more date phrases ----

test('weekday names resolve to the next such day on or after today', () => {
  // TODAY 2026-11-14 is a Saturday
  assert.equal(parseStayRequest('for 2 nights from friday', TODAY).startDate, '2026-11-20');
  assert.equal(parseStayRequest('for 2 nights from friday', TODAY).nights, 2);
  assert.equal(parseStayRequest('this saturday', TODAY).startDate, '2026-11-14');
  assert.equal(parseStayRequest('next monday', TODAY).startDate, '2026-11-16');
  assert.equal(parseStayRequest('on Sunday', TODAY).startDate, '2026-11-15');
  assert.equal(parseStayRequest('wednesday', '2026-11-11').startDate, '2026-11-11');
});

test('next weekend is the Saturday a week after this weekend, 2 nights', () => {
  const r = parseStayRequest('next weekend', TODAY);
  assert.equal(r.startDate, '2026-11-21');
  assert.equal(r.nights, 2);
  assert.equal(parseStayRequest('next weekend', '2026-11-11').startDate, '2026-11-21');
  assert.equal(parseStayRequest('next weekend for 3 nights', TODAY).nights, 3);
});

// ---- fix round 1: planStay robustness and assumptions ----

test('assumptions list every default applied', () => {
  const plan = planStay(EMPTY, [room()], TODAY);
  assert.deepEqual(plan.assumptions, [
    'Dates were not given, so this starts today.',
    'Number of guests was not given, so this assumes 1 guest.',
    'Length of stay was not given, so this is 1 night.'
  ]);
});

test('assumptions are empty when nothing was assumed', () => {
  const plan = planStay(
    { ...EMPTY, guests: 2, nights: 2, startDate: '2026-11-20' },
    [room()],
    TODAY
  );
  assert.deepEqual(plan.assumptions, []);
});

test('invalid startDate is treated as not given', () => {
  const plan = planStay({ ...EMPTY, startDate: 'garbage', guests: 1, nights: 1 }, [room()], TODAY);
  assert.equal(plan.ok, true);
  assert.equal(plan.startDate, TODAY);
  assert.deepEqual(plan.assumptions, ['Dates were not given, so this starts today.']);
});

test('invalid today never produces a broken plan', () => {
  for (const today of [undefined, null, 'bad', '', 20261114, '2026-13-45']) {
    for (const startDate of [null, 'garbage']) {
      const plan = planStay({ ...EMPTY, startDate }, [room()], today);
      assert.equal(plan.ok, false);
      assert.equal(typeof plan.reason, 'string');
      assert.ok(plan.reason.length > 0);
    }
  }
});

test('huge nights returns ok:false instead of a NaN date', () => {
  const plan = planStay({ ...EMPTY, nights: 1e9 }, [room()], TODAY);
  assert.equal(plan.ok, false);
  assert.match(plan.reason, /60 nights/);
});

test('every ok plan has well-formed dates', () => {
  const plan = planStay({ ...EMPTY, nights: 60 }, [room()], TODAY);
  assert.equal(plan.ok, true);
  assert.match(plan.startDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(plan.endDate, /^\d{4}-\d{2}-\d{2}$/);
});
