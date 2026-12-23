import test from 'node:test';
import assert from 'node:assert/strict';
import { compatible } from '../crew.mjs';

test('accepts ordinary JavaScript numbers and exclusions', () => {
  assert.equal(compatible('Coordinates are JavaScript numbers.'), true);
  assert.equal(compatible('Raw JSON tokens are out of scope.'), true);
  assert.equal(compatible('Arbitrary-precision input is not supported.'), true);
});

test('rejects incompatible requirements', () => {
  for (const contract of ['Require raw JSON tokens.', 'Preserve lossless JSON tokens.', 'Accept unbounded integers.', 'Accept arbitrary precision numeric input.', 'Allow unlimited magnitudes.']) {
    assert.equal(compatible(contract), false, contract);
  }
  assert.equal(compatible(null), false);
});

test('checks separate clauses independently', () => {
  assert.equal(compatible('Raw JSON tokens are out of scope. Accept unbounded integers.'), false);
});