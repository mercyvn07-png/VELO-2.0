import assert from 'node:assert/strict';
import test from 'node:test';
import { EN } from '../../frontend/src/i18n/en.js';
import { TA } from '../../frontend/src/i18n/ta.js';

test('Frontend EN and Tamil (ta) translation dictionaries have 1:1 key parity', () => {
  const enKeys = Object.keys(EN).sort();
  const taKeys = Object.keys(TA).sort();
  assert.deepEqual(taKeys, enKeys);
  for (const key of enKeys) {
    assert.ok((TA as Record<string, string>)[key]?.trim().length > 0, `Empty TA value for ${key}`);
  }
});
