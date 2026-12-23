import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {open} from '../store.mjs'
import {fixture,job} from './fixture.mjs'

test('drain continues past an isolated blocked job and explicit retry restores its budget',async()=>{
  const root=mkdtempSync(join(tmpdir(),'queue-retry-'))
  const store=open(root)
  try{
    const first=store.enqueue({...job,description:'First isolated job'})
    const second=store.enqueue({...job,description:'Second independent job'})
    let failures=0
    await assert.rejects(store.drain(async(role,prompt)=>{
      if(role==='scout'&&prompt.includes('First isolated job')){
        failures++
        throw Error('isolated failure')
      }
      return fixture(role,prompt)
    }),/Retry budget exhausted/)
    assert.equal(failures,3)
    assert.equal(store.snapshot(first).status,'blocked')
    assert.equal(store.snapshot(second).status,'verified')
    const before=store.snapshot(first).events
    store.retry(first,{renew:true})
    await store.drain(fixture)
    const retried=store.snapshot(first)
    assert.equal(retried.status,'verified')
    assert.deepEqual(retried.events.slice(0,before.length),before)
    assert.equal(retried.events.filter(e=>e.role==='scout'&&e.event==='attempt 1').length,2)
  }finally{
    store.close()
    rmSync(root,{recursive:true,force:true})
  }
})

test('shared authentication failure stops the drain and leaves later jobs queued',async()=>{
  const root=mkdtempSync(join(tmpdir(),'queue-auth-'))
  const store=open(root)
  try{
    const first=store.enqueue({...job,description:'Authentication failure'})
    const second=store.enqueue({...job,description:'Must remain queued'})
    await assert.rejects(store.drain(async(role,prompt)=>{
      if(role==='scout')throw Error('Tirion unavailable')
      return fixture(role,prompt)
    }),/Tirion unavailable/)
    assert.equal(store.snapshot(first).status,'blocked')
    assert.equal(store.snapshot(second).status,'queued')
  }finally{
    store.close()
    rmSync(root,{recursive:true,force:true})
  }
})