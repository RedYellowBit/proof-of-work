import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {open} from '../store.mjs'
import {fixture,job} from './fixture.mjs'
import {publicLog,summarize} from '../verify-run.mjs'
const temp=()=>mkdtempSync(join(tmpdir(),'proof-test-'))
test('public measurements are chronological, distinct and supported by agent handoffs',()=>{
 const events=publicLog()
 const run=summarize(events)
 assert.equal(run.batches,361)
 assert.equal(run.tested,879538)
 assert.equal(run.resolved,845131)
 assert.ok(run.spanSeconds>=21600)
 assert.ok(run.longestGapSeconds<73)
 assert.equal(run.completions,3)
 assert.throws(()=>summarize(events.filter(e=>e.event!=='observation complete')))
 assert.throws(()=>summarize(events.filter((_,i)=>i!==5)))
 const duplicate=structuredClone(events)
 for(let i=4;i<=6;i++)duplicate[i].sourceTime=events[1].sourceTime
 assert.throws(()=>summarize(duplicate))
})
test('a cancelled job releases the queue, and a retry reuses its checkpoint',async()=>{
 const db=open(temp())
 try{
  const first=db.enqueue(job)
  const second=db.enqueue({...job,description:'Another brief'})
  const third=db.enqueue({...job,description:'Cancel before start'})
  assert.ok(db.cancel(third))
  let cancelled=false
  await db.drain((role,prompt)=>{
   if(!cancelled&&role==='architect'){cancelled=db.cancel(first)}
   return fixture(role,prompt)
  })
  assert.equal(db.snapshot(first).status,'cancelled')
  assert.equal(db.snapshot(second).status,'verified')
  assert.equal(db.snapshot(third).status,'cancelled')
  db.retry(first)
  await db.drain(fixture)
  assert.equal(db.snapshot(first).status,'verified')
  assert.equal(db.snapshot(first).events.filter(e=>e.role==='scout'&&e.event==='completed').length,1)
 }finally{db.close()}
})
test('a transient failure backs off then resumes with its attempt recorded',async()=>{
 const db=open(temp())
 let failed=false
 try{
  const id=db.enqueue(job)
  await db.drain((role,prompt)=>{
   if(!failed){failed=true;throw Error('Tirion transient')}
   return fixture(role,prompt)
  })
  const run=db.snapshot(id)
  assert.equal(run.status,'verified')
  assert.ok(run.events.some(e=>e.event==='backoff ended'))
 }finally{db.close()}
})
