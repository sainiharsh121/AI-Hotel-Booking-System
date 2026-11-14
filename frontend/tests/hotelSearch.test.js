import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GURGAON_HOTELS } from '../src/data/gurgaonHotels.js';
import { normalize, searchHotels } from '../src/lib/hotelSearch.js';

const ids = (list) => list.map((h) => h.id);
const sorted = (list) => ids(list).sort();

test('normalize lowercases, strips diacritics and collapses whitespace', () => {
  assert.equal(normalize('  The   Oberoi,  Gurgaon '), 'the oberoi gurgaon');
  assert.equal(normalize('Café'), 'cafe');
});

test('normalize maps gurugram to gurgaon and & to and', () => {
  assert.equal(normalize('Gurugram'), 'gurgaon');
  assert.equal(normalize('Hotel & Residences'), 'hotel and residences');
});

test('normalize turns punctuation into spaces', () => {
  assert.equal(normalize('Sector 29 / MG Road'), 'sector 29 mg road');
  assert.equal(normalize('Gurugram–Sohna Belt'), 'gurgaon sohna belt');
});

test('oberoi finds only The Oberoi', () => {
  const result = searchHotels('oberoi');
  assert.deepEqual(ids(result), ['the-oberoi-gurgaon']);
});

test('oberoi does not match unrelated hotels (fuzzy is not too loose)', () => {
  const result = searchHotels('oberoi');
  assert.equal(result.length, 1);
  assert.ok(!ids(result).includes('trident-gurgaon'));
  assert.ok(!ids(result).includes('hyatt-regency-gurgaon'));
});

test('search is case-insensitive', () => {
  assert.deepEqual(ids(searchHotels('OBEROI')), ids(searchHotels('oberoi')));
});

test('lemon finds both Lemon Tree hotels', () => {
  assert.deepEqual(sorted(searchHotels('lemon')), [
    'lemon-tree-premier-1-leisure-valley-gurugram',
    'lemon-tree-premier-city-center-gurugram'
  ]);
});

test('taj finds Taj City Centre', () => {
  assert.deepEqual(ids(searchHotels('taj')), ['taj-city-centre-gurugram']);
});

test('radisson finds the Udyog Vihar and Sohna Road entries', () => {
  assert.deepEqual(sorted(searchHotels('radisson')), [
    'radisson-blu-plaza-sohna-road',
    'radisson-gurugram-udyog-vihar'
  ]);
});

test('sector 29 finds Crowne Plaza, both Lemon Trees and Westin', () => {
  assert.deepEqual(sorted(searchHotels('sector 29')), [
    'crowne-plaza-gurgaon',
    'lemon-tree-premier-1-leisure-valley-gurugram',
    'lemon-tree-premier-city-center-gurugram',
    'the-westin-gurgaon-new-delhi'
  ]);
});

test('gurugram and gurgaon give the same result', () => {
  assert.deepEqual(ids(searchHotels('gurugram')), ids(searchHotels('gurgaon')));
  assert.ok(searchHotels('gurgaon').length > 0);
});

test('every typed prefix of gurugram matches the same hotels as gurgaon', () => {
  const expected = ids(searchHotels('gurgaon'));
  assert.equal(expected.length, GURGAON_HOTELS.length);
  for (const prefix of ['gur', 'guru', 'gurug', 'gurugr', 'gurugra', 'gurugram']) {
    assert.deepEqual(ids(searchHotels(prefix)), expected, `prefix ${prefix}`);
  }
});

test('partial gurugram inside a multi-token query behaves like gurgaon', () => {
  const expected = ids(searchHotels('radisson gurgaon'));
  assert.equal(expected.length, 2);
  for (const q of ['radisson gur', 'radisson guru', 'radisson gurug', 'radisson gurugra']) {
    assert.deepEqual(ids(searchHotels(q)), expected, `query ${q}`);
  }
});

test('fuzzy: oberoy resolves to The Oberoi', () => {
  assert.ok(ids(searchHotels('oberoy')).includes('the-oberoi-gurgaon'));
});

test('fuzzy: raddison resolves to both Radisson entries', () => {
  const found = ids(searchHotels('raddison'));
  assert.ok(found.includes('radisson-gurugram-udyog-vihar'));
  assert.ok(found.includes('radisson-blu-plaza-sohna-road'));
});

test('nonsense query returns an empty list', () => {
  assert.deepEqual(searchHotels('zzzz'), []);
});

test('regex-special and very long queries do not throw', () => {
  for (const q of ['(', '[', '\\', '.*', '+', '?', '$^', 'a'.repeat(500)]) {
    assert.doesNotThrow(() => searchHotels(q), `query ${JSON.stringify(q)}`);
    assert.ok(Array.isArray(searchHotels(q)));
  }
});

test('non-string query does not throw', () => {
  assert.equal(searchHotels(undefined).length, GURGAON_HOTELS.length);
  assert.equal(searchHotels(null).length, GURGAON_HOTELS.length);
});

test('empty and whitespace queries return every hotel in dataset order', () => {
  assert.equal(GURGAON_HOTELS.length, 15);
  assert.deepEqual(ids(searchHotels('')), ids(GURGAON_HOTELS));
  assert.deepEqual(ids(searchHotels('   ')), ids(GURGAON_HOTELS));
});

test('name-prefix hit ranks before a location-only hit', () => {
  // "sector" is in many locations; make a fixture where one name starts with it.
  const hotels = [
    { id: 'a', hotel_name: 'Plain Inn', details: { location_hub: 'Sector 9, Gurugram' } },
    { id: 'b', hotel_name: 'Sector Suites', details: { location_hub: 'Elsewhere' } }
  ];
  assert.deepEqual(ids(searchHotels('sector', hotels)), ['b', 'a']);
});

test('ranking: name prefix, then name substring, then location substring', () => {
  const hotels = [
    { id: 'loc', hotel_name: 'Alpha Hotel', details: { location_hub: 'Near Grand Road' } },
    { id: 'sub', hotel_name: 'The Grand Palace', details: { location_hub: 'Elsewhere' } },
    { id: 'pre', hotel_name: 'Grand Stay', details: { location_hub: 'Elsewhere' } }
  ];
  assert.deepEqual(ids(searchHotels('grand', hotels)), ['pre', 'sub', 'loc']);
});

test('real data: Taj prefix query ranks name hit first', () => {
  const result = searchHotels('taj');
  assert.equal(result[0].id, 'taj-city-centre-gurugram');
});

test('performance: 1000 searches over 15 hotels average under 1 ms', () => {
  const queries = ['oberoi', 'lemon', 'sector 29', 'raddison', 'zzzz'];
  searchHotels('warmup');
  const start = process.hrtime.bigint();
  for (let i = 0; i < 1000; i += 1) {
    searchHotels(queries[i % queries.length]);
  }
  const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;
  assert.ok(elapsedMs / 1000 < 1, `average ${(elapsedMs / 1000).toFixed(3)} ms`);
});
