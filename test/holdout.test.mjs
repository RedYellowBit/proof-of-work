import { test } from 'node:test';
import assert from 'node:assert/strict';
import { builderView } from '../crew.mjs';

const cases = [
  { input: 1, expected: 2 },
  { input: 2, expected: 4 },
  { input: 'hidden-input', expected: 'hidden-output' }
];

test('initial builder view withholds the final case', () => {
  const view = builderView({ plan: { contract: 'double', cases } });
  assert.deepEqual(view.plan.cases, cases.slice(0, -1));
  assert.doesNotMatch(JSON.stringify(view), /hidden-input|hidden-output/);
});

test('builder view does not mutate durable state', () => {
  const state = { plan: { contract: 'double', cases: structuredClone(cases) } };
  const original = structuredClone(state);
  builderView(state);
  assert.deepEqual(state, original);
});

test('repair after measured failure receives full state', () => {
  const state = { plan: { cases: structuredClone(cases) }, tests: { passed: false }, review: { approved: false, findings: 'failure' } };
  assert.deepEqual(builderView(state), state);
});
test('passing results do not reveal hidden cases on an unrelated repair',()=>{
 const view=builderView({plan:{cases},tests:{passed:true,results:cases}})
 assert.doesNotMatch(JSON.stringify(view),/hidden-input|hidden-output/)
})
