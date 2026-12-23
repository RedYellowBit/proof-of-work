import test from 'node:test'
import assert from 'node:assert/strict'
import {dampedFlag,validateHistory} from '../validation.mjs'

test('half-trend rule preserves zero stock and never adds an alert',()=>{
  for(let b=0;b<=15;b++)for(let d=0;d<=15;d++)for(let p=0;p<=15;p++){
    const flag=dampedFlag([b,d,p])
    const original=Number(2*b<=p+1)+2*Number(d+p<=b+1)
    assert.equal(flag & ~original,0)
    if(!b)assert.equal(flag & 1,original & 1)
    if(!d)assert.equal(flag & 2,original & 2)
  }
})

test('compare the exact historical cohorts, including extra misses',()=>{
  const {baseline,frozen,damped}=validateHistory()
  assert.deepEqual([baseline,frozen,damped].map(m=>[m.pairs,m.fp,m.fn]),[
    [231564,37096,3160],[231564,36880,3160],[231564,32465,3398]
  ])
  assert.ok(damped.f1>baseline.f1)
  assert.ok(damped.recall>=baseline.recall-0.02)
})
