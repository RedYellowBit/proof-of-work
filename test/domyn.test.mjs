import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {review} from '../review.mjs'
import {forecast} from '../forecast.mjs'
test('university press example flags outline jumps and blank headings',async()=>{
  const {state}=JSON.parse(readFileSync('examples/press.json'))
  const cases=state.tests.results.map(({input,expected})=>({input,expected}))
  assert.equal(cases.length,8)
  assert.equal((await review(state.build.code,cases)).passed,true)
})
test('baseline scores use only prior outcomes of the same workflow',()=>{
  assert.equal(forecast([],1),0.5)
  const history=[{actual:1,workflowId:1},...Array(30).fill({actual:0,workflowId:1}),{actual:1,workflowId:2}]
  assert.equal(forecast(history,1),1/32)
  assert.equal(forecast(history,2),2/3)
})
test('Domyn evaluator satisfies supplied and independent cases in fresh isolates',async()=>{
  const {state}=JSON.parse(readFileSync('examples/domyn.json'))
  const cases=state.tests.results.map(({input,expected})=>({input,expected}))
  assert.equal(cases.length,12)
  assert.equal((await review(state.build.code,cases)).passed,true)
})
