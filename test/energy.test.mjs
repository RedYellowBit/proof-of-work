import test from 'node:test'
import assert from 'node:assert/strict'
import {review} from '../review.mjs'
import {builderView} from '../crew.mjs'
import energy from '../examples/energy.json' with {type:'json'}

test('replay the dashboard contract and independently derived comparison cases',async()=>{
 const {build,plan}=energy.state
 const cases=[...plan.cases,...energy.independent.results.map(({input,expected})=>({input,expected}))]
 const replay=await review(build.code,cases)
 assert.ok(replay.passed)
})
test('repair exposes the failed case while preserving the other holdout',()=>{
 const cases=energy.state.plan.cases
 const results=cases.map((row,i)=>({...row,passed:i!==cases.length-1}))
 const view=builderView({plan:{cases},tests:{passed:false,results},challenge:true})
 assert.deepEqual(view.plan.cases,[...cases.slice(0,-2),cases.at(-1)])
 assert.deepEqual(view.tests.results.map(r=>r.input),view.plan.cases.map(c=>c.input))
})
