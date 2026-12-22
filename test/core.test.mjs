import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {open} from '../store.mjs'
import {execute} from '../review.mjs'
import {publicIP,companyURL,visibleText,research} from '../research.mjs'
test('discard active website content, bound excerpts, reject local URLs',async()=>{
  assert.equal(visibleText('<script>skip()</script><p>A &amp; B</p><style>hidden</style>'),'A & B')
  assert.equal(visibleText('x'.repeat(5000)).length,4500)
  for(const url of ['http://example.org','https://localhost','https://127.1','https://example.org:9999','https://example.org?q=1'])assert.throws(()=>companyURL(url))
  assert.equal((await research('')).status,'No URL supplied')
})
import {fixture,job} from './fixture.mjs'
import {oracle} from '../oracle.mjs'
import {morning} from '../morning.mjs'
const temp=()=>mkdtempSync(join(tmpdir(),'proof-'))
test('Tirion reference oracle pairs stops, resolves ties and rejects duplicates',()=>{
  const events=['stop','stop','resume'].map((kind,i)=>({kind,id:String(i),atMs:i===2?21:10}))
  const input={gapThresholdMs:10,events:events.toReversed()}
  const result=oracle(input)
  assert.deepEqual(result.unpairedStopIds,['0'])
  assert.deepEqual(result.recoveries,[{resumeId:'2',stopId:'1'}])
  assert.equal(result.gaps[0].durationMs,11)
  assert.equal(oracle({...input,events:[...events,events[0]]}).error,'INVALID_INPUT')
})
test('report counts only measured passes and actual recoveries',()=>{
  const text=morning({tests:{results:[{passed:true},{passed:false}]}},[{event:'recovered'}])
  assert.match(text,/1 passed \/ 2 total/)
  assert.match(text,/Recovery events: 1/)
  assert.match(text,/Status: unknown/)
})
test('QuickJS denies host capabilities and stops runaway code',async()=>{
  assert.equal(await execute('()=>typeof process+typeof fetch',null),'undefinedundefined')
  await assert.rejects(execute('()=>{while(true){}}',0))
})
test('public sources only',()=>{
  for(const ip of ['127.0.0.1','192.168.0.1','169.254.169.254','::1','10.0.1.1'])assert.equal(publicIP(ip),false)
  assert.equal(publicIP('8.8.8.8'),true)
  const page = new URL('https://example.invalid/')
  for (const field of ['username', 'password']) {
    const invalid = new URL(page)
    invalid[field] = crypto.randomUUID()
    assert.throws(() => companyURL(invalid.href), /credentials/)
  }
})
test('hard kill during build, recover through Omega, fix once, deduplicate',async()=>{
  const dir=temp()
  const child=spawnSync(process.execPath,[fileURLToPath(new URL('./fixture.mjs',import.meta.url)),'interrupt'],{cwd:dir,timeout:30000})
  assert.notEqual(child.status,0)
  const db=open(join(dir,'runs'))
  const id=db.enqueue(job)
  assert.equal(db.snapshot(id).status,'running',child.stderr.toString())
  const calls=[]
  await db.drain((role,prompt)=>{calls.push(role);return fixture(role,prompt)})
  assert.deepEqual(calls,['builder','reviewer','builder','reviewer','pitcher'])
  assert.equal(db.snapshot(id).status,'verified')
  assert.ok(db.snapshot(id).events.some(e=>e.event==='recovered'))
  assert.equal(db.enqueue(job),id)
  await db.drain(()=>assert.fail())
  db.close()
})
test('invalid model response stops after three attempts across resumes',async()=>{
  const db=open(temp()),id=db.enqueue(job)
  let calls=0
  const fail=()=>{calls++;return {}}
  await assert.rejects(db.drain(fail))
  db.retry(id)
  await assert.rejects(db.drain(fail))
  assert.equal(calls,3)
  db.close()
})
