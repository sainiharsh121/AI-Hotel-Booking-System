import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitLead } from '../src/lib/leadText.js';
import { RAJMAHAL_DETAILS } from '../src/data/gurgaonHotels.js';

test('splitLead rebuilds every Rajmahal string exactly', () => {
  const entries = Object.entries(RAJMAHAL_DETAILS);
  assert.equal(entries.length, 7);
  for (const [key, text] of entries) {
    const { lead, sep, rest } = splitLead(text);
    assert.equal((lead ?? '') + sep + rest, text, key);
  }
});

test('splitLead splits at the first separator only', () => {
  const { lead, sep, rest } = splitLead('A — B — C');
  assert.deepEqual({ lead, sep, rest }, { lead: 'A', sep: ' — ', rest: 'B — C' });
});

test('splitLead leaves text without a separator whole', () => {
  assert.deepEqual(splitLead('Information not confirmed'), {
    lead: null,
    sep: '',
    rest: 'Information not confirmed'
  });
});
