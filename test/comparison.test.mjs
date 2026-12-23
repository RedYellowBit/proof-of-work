import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, metrics } from '../comparison.mjs';

test('rejects invalid rows and counts', () => {
  for (const rows of [null, {}, [null], [[1, 2, 3, 0]], [[1, 2, 3, 0, 1, 2]], [[-1, 0, 0, 0, 1]], [[0, 0, 0, 3, 1]], [[0, 0, 0, 0, 0]], [[0, 0, 0, 0, 1.5]], [[Number.MAX_SAFE_INTEGER + 1, 0, 0, 0, 1]]]) {
    assert.throws(() => compare(rows));
  }
  assert.throws(() => metrics({ tp: -1, fp: 0, tn: 0, fn: 0 }));
  assert.throws(() => compare([[0, 0, 0, 0, Number.MAX_SAFE_INTEGER], [0, 0, 0, 0, 1]]), RangeError);
});

test('counts weighted outcomes and the missed-signal tradeoff', () => {
  const result = compare([[4, 10, 7, 0, 3], [4, 10, 7, 1, 2], [1, 0, 0, 2, 4]]);
  assert.deepEqual(result.baseline, metrics({ tp: 6, fp: 3, tn: 9, fn: 0 }));
  assert.deepEqual(result.candidate, metrics({ tp: 4, fp: 0, tn: 12, fn: 2 }));
});

test('handles class imbalance and undefined ratios', () => {
  const m = metrics({ tp: 1, fp: 2, tn: 997, fn: 0 });
  assert.equal(m.precision, 1 / 3);
  assert.equal(m.recall, 1);
  assert.equal(m.fpr, 2 / 999);
  assert.equal(m.pairs, 500);
  assert.deepEqual(metrics({ tp: 0, fp: 0, tn: 0, fn: 0 }), {
    tp: 0, fp: 0, tn: 0, fn: 0, precision: null, recall: null,
    f1: null, fpr: null, fnr: null, pairs: 0
  });
  assert.equal(metrics({ tp: 0, fp: 1, tn: 0, fn: 0 }).f1, 0);
  assert.equal(metrics({ tp: 0, fp: 0, tn: 1, fn: 0 }).recall, null);
});

test('uses exact comparisons at the safe integer boundary', () => {
  const m = Number.MAX_SAFE_INTEGER;
  const result = compare([[m, m, m, 0, 1]]);
  assert.equal(result.baseline.fp, 0);
  assert.equal(result.baseline.tn, 2);
});
