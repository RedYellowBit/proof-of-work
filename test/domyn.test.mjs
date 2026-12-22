import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {review} from '../review.mjs'
test('Domyn evaluator satisfies supplied and independent cases in fresh isolates',async()=>{
  const {state}=JSON.parse(readFileSync('examples/domyn.json'))
  const cases=state.tests.results.map(({input,expected})=>({input,expected}))
  assert.equal(cases.length,12)
  assert.equal((await review(state.build.code,cases)).passed,true)
})
