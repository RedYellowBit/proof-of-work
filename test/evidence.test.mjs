import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyQuotes, distinctCases } from '../crew.mjs';

test('quotes must be exact excerpts of supplied source text', () => {
  const source = { status:'Retrieved', excerpt: 'We build practical tools.', url:'https://example.com' };
  assert.equal(verifyQuotes(source, { quotes: ['build practical'] }), true);
  assert.equal(verifyQuotes(source, { quotes: [] }), false);
  assert.equal(verifyQuotes(source, {}), false);
  assert.equal(verifyQuotes(source, { quotes: ['Build practical'] }), false);
  assert.equal(verifyQuotes(source, { quotes: [''] }), false);
  assert.equal(verifyQuotes(source, { quotes: 'tools' }), false);
  assert.equal(verifyQuotes(source, null), false);
});

test('cases require three structurally distinct JSON inputs', () => {
  const cases = [
    { input: { a: 1, b: 2 }, expected: { x: 1, y: 2 } },
    { input: [1, 2], expected: null },
    { input: 3, expected: true }
  ];
  assert.equal(distinctCases(cases), true);
  assert.equal(distinctCases([...cases, { input: { b: 2, a: 1 }, expected: { y: 2, x: 1 } }]), true);
  assert.equal(distinctCases([...cases, { input: { b: 2, a: 1 }, expected: false }]), false);
  assert.equal(distinctCases([cases[0], { input: { b: 2, a: 1 }, expected: cases[0].expected }, cases[1]]), false);
});

test('cases reject malformed rows and non-JSON values', () => {
  assert.equal(distinctCases(null), false);
  assert.equal(distinctCases([null, {}, {}]), false);
  assert.equal(distinctCases([{ input: 1 }, { input: 2, expected: 2 }, { input: 3, expected: 3 }]), false);
  assert.equal(distinctCases([{ input: undefined, expected: 1 }, { input: 2, expected: 2 }, { input: 3, expected: 3 }]), false);
  assert.equal(distinctCases([{ input: NaN, expected: 1 }, { input: 2, expected: 2 }, { input: 3, expected: 3 }]), false);
});
test('source metadata and unavailable pages cannot substantiate claims', () => {
  assert.equal(verifyQuotes({status:'Retrieved',excerpt:'Hello',url:'Company'}, {quotes:['Company']}),false)
  assert.equal(verifyQuotes({status:'Unavailable'}, {quotes:['Hello']}),false)
  assert.equal(verifyQuotes({status:'Unavailable'}, {quotes:[]}),true)
})

test('canonical inputs distinguish Unicode keys that collate equally',()=>{
  const a='\u00e9',b='e\u0301'
  const first={input:{[a]:1,[b]:2},expected:true}
  const reversed={input:{[b]:2,[a]:1},expected:true}
  assert.equal(distinctCases([first,reversed,{input:1,expected:true}]),false)
})