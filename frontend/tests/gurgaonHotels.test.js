import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPARISON_FIELDS,
  RAJMAHAL_DETAILS,
  GURGAON_HOTELS
} from '../src/data/gurgaonHotels.js';

const KEYS = [
  'room_availability',
  'fast_booking',
  'ai_booking_agent',
  'dishes_variety',
  'cleaned_every_corner',
  'swimming_pool',
  'guest_parking'
];

test('fields are the seven spec labels in order', () => {
  assert.deepEqual(
    COMPARISON_FIELDS.map((f) => f.key),
    KEYS
  );
  assert.deepEqual(
    COMPARISON_FIELDS.map((f) => f.label),
    [
      'Room Availability',
      'Fast Booking',
      'AI Agents (Demand-Based Booking with 1-Click Verification)',
      'Dishes Variety',
      'Cleaned Every Corner',
      'Swimming Pool',
      'Parking for Guest'
    ]
  );
});

test('every hotel has a unique kebab-case id', () => {
  const ids = GURGAON_HOTELS.map((h) => h.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  }
});

test('every hotel has non-empty location_hub and all seven FieldKey details', () => {
  for (const hotel of GURGAON_HOTELS) {
    assert.equal(typeof hotel.verified, 'boolean', hotel.id);
    assert.ok(hotel.details.location_hub.trim().length > 0, hotel.id);
    for (const key of KEYS) {
      assert.equal(typeof hotel.details[key], 'string', `${hotel.id}.${key}`);
      assert.ok(hotel.details[key].trim().length > 0, `${hotel.id}.${key}`);
    }
  }
});

test('all 15 spec hotel names are present', () => {
  const expected = [
    'The Oberoi, Gurgaon',
    'Trident, Gurgaon',
    'The Leela Ambience Gurugram Hotel & Residences',
    'Taj City Centre, Gurugram',
    'Crowne Plaza Gurgaon, an IHG Hotel',
    'Lemon Tree Premier, City Center, Gurugram',
    'Lemon Tree Premier-1, Leisure Valley, Gurugram',
    'Radisson Gurugram Udyog Vihar',
    'Hyatt Regency Gurgaon',
    'The Westin Gurgaon, New Delhi',
    'Courtyard by Marriott Gurugram Downtown',
    'DoubleTree by Hilton Gurugram Baani Square',
    'Hilton Garden Inn Gurgaon Baani Square',
    'Radisson Blu Plaza / Sohna Road Properties',
    'ITC Grand Bharat, A Luxury Collection Retreat'
  ];
  const names = GURGAON_HOTELS.map((h) => h.hotel_name);
  for (const name of expected) {
    assert.ok(names.includes(name), `missing ${name}`);
  }
  assert.equal(GURGAON_HOTELS.length, 15);
});

test('Sector 29 hotels carry the literal text in location_hub', () => {
  const sector29 = GURGAON_HOTELS.filter((h) => h.details.location_hub.includes('Sector 29'));
  assert.ok(sector29.length >= 4);
});

test('RAJMAHAL_DETAILS has all seven keys', () => {
  assert.deepEqual(Object.keys(RAJMAHAL_DETAILS).sort(), [...KEYS].sort());
  for (const key of KEYS) {
    assert.ok(RAJMAHAL_DETAILS[key].trim().length > 0, key);
  }
});
