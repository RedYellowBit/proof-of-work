import { test } from 'node:test';
import assert from 'node:assert/strict';
import { builderView } from '../crew.mjs';

const cases = [
  { input: { a: 1, b: [2, null] }, expected: 'hidden-answer' },
  { input: 1, expected: 'one' },
  { input: 2, expected: 'two' },
  { input: { b: [2, null], a: 1 }, expected: 'hidden-answer' }
];
const measured = cases.map(item => ({ ...item, actual: item.expected, passed: true }));

test('withholds every duplicate of the hidden input without mutating state', () => {
  const state = { plan: { contract: 'example', cases: structuredClone(cases) } };
  const original = structuredClone(state);
  const view = builderView(state);
  assert.deepEqual(view.plan.cases, cases.slice(1, 3));
  assert.doesNotMatch(JSON.stringify(view), /hidden-answer/);
  assert.deepEqual(state, original);
});

test('unrelated failure exposes only nonhidden measured results', () => {
  const results = structuredClone(measured);
  results[1] = { ...results[1], actual: 'wrong', passed: false };
  const state = { plan: { cases: structuredClone(cases) }, tests: { passed: false, results } };
  const original = structuredClone(state);
  const view = builderView(state);
  assert.deepEqual(view.plan.cases, cases.slice(1, 3));
  assert.deepEqual(view.tests.results, results.slice(1, 3));
  assert.doesNotMatch(JSON.stringify(view), /hidden-answer/);
  assert.deepEqual(state, original);
});

test('a measured failure for the hidden input exposes it for repair', () => {
  const results = structuredClone(measured);
  results[0] = { ...results[0], actual: 'wrong', passed: false };
  const state = { plan: { cases }, tests: { passed: false, results } };
  assert.deepEqual(builderView(state), state);
});

test('legacy failure without results preserves the original view', () => {
  for (const tests of [{ passed: false }, { passed: false, results: [] }]) {
    const state = { plan: { cases }, tests };
    assert.deepEqual(builderView(state), state);
  }
});

test('passing results are not included in the builder view', () => {
  const view = builderView({ plan: { cases }, tests: { passed: true, results: measured } });
  assert.equal(view.tests, undefined);
  assert.doesNotMatch(JSON.stringify(view), /hidden-answer/);
});
