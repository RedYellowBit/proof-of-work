import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execute,review} from '../review.mjs'

const {code,cases}=JSON.parse(readFileSync(new URL('../examples/podcast.json',import.meta.url),'utf8'))

// A separate per-second counter checks the generated difference-array implementation.
function countSeconds({duration,chapters}){
  const count=new Uint16Array(duration)
  for(const {start,end} of chapters){
    for(let second=start;second<end;second++)count[second]++
  }
  return {gapSeconds:count.filter(n=>n===0).length,overlapSeconds:count.filter(n=>n>=2).length}
}

function sample(seed){
  const duration=1+(seed*41)%173
  const chapters=Array.from({length:seed%24},(_,j)=>{
    const start=(j*97+seed*3)%duration
    return {start,end:start+1+((seed+j*11)%(duration-start))}
  })
  return {duration,chapters}
}

test('podcast prototype passes all three planned cases',async()=>{
  const result=await review(code,cases)
  assert.equal(result.results.length,3)
  assert.ok(result.passed)
})

test('89 independent timelines replay identically twice inside QuickJS',async()=>{
  const patterns=[[],[[0,1]],[[0,60]],[[5,10],[10,15]],[[30,50],[0,35]],[[1,4],[1,4],[1,4]],[[0,60],[2,50],[5,10]],[[10,11],[11,12],[13,14],[14,20]]]
  const inputs=patterns.map(p=>({duration:60,chapters:p.map(([start,end])=>({start,end}))}))
  for(let seed=1;seed<=80;seed++)inputs.push(sample(seed))
  inputs.push({duration:7200,chapters:Array.from({length:500},(_,i)=>({start:i,end:7200-i}))})
  assert.equal(new Set(inputs.map(input=>JSON.stringify(input))).size,89)
  for(const input of inputs){
    for(const item of cases)assert.notDeepEqual(input,item.input)
    const expected=countSeconds(input)
    assert.deepEqual(await execute(code,input),expected)
    assert.deepEqual(await execute(code,input),expected)
  }
})

test('podcast prototype rejects malformed and oversized timelines',async()=>{
  const invalid=[null,{duration:0,chapters:[]},{duration:7201,chapters:[]},
    {duration:20,chapters:[{start:9,end:8}]},{duration:20,chapters:[{start:0,end:21}]},
    {duration:20,chapters:Array.from({length:501},()=>({start:0,end:1}))}]
  for(const input of invalid)await assert.rejects(execute(code,input),/Syntax, runtime or resource limit/)
})
