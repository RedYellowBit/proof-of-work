import {mainQuality} from './quality.mjs'
import {resources} from './cache.mjs'
import {priority} from './opportunity.mjs'
import {mkdirSync,writeFileSync,renameSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {run,validate} from './crew.mjs'
import {setTimeout as delay} from 'node:timers/promises'

export function open(root='runs'){
  mkdirSync(root,{recursive:true})
  const db=new DatabaseSync(join(root,'queue.sqlite'))
  db.exec(`PRAGMA busy_timeout=5000;
  CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, job TEXT, status TEXT, result TEXT);
  CREATE TABLE IF NOT EXISTS steps(id TEXT,n INTEGER,tries INTEGER,value TEXT,PRIMARY KEY(id,n));
  CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY,id TEXT,at TEXT,role TEXT,event TEXT);`)
  const cache=resources(db)
  db.exec('CREATE INDEX IF NOT EXISTS events_job_seq ON events(id,seq); CREATE INDEX IF NOT EXISTS jobs_status ON jobs(status)')
  function log(id,role,event){
    db.prepare('INSERT INTO events(id,at,role,event) VALUES(?,?,?,?)').run(id,new Date().toISOString(),role,event)
    console.log(new Date().toISOString(),id.slice(0,8),role,event)
  }
  function enqueue(input){
    const job=JSON.stringify(validate(input))
    const id=createHash('sha256').update('v1'+job).digest('hex')
    if(db.prepare("INSERT OR IGNORE INTO jobs VALUES(?,?,'queued',NULL)").run(id,job).changes)log(id,'omega','queued')
    return id
  }
  const events=id=>db.prepare('SELECT at,role,event FROM events WHERE id=? ORDER BY seq').all(id)
  function snapshot(id){
    const row=db.prepare('SELECT * FROM jobs WHERE id=?').get(id)
    if(!row)return null
    const latest=db.prepare('SELECT value FROM steps WHERE id=? AND value IS NOT NULL ORDER BY n DESC LIMIT 1').get(id)
    return {id,status:row.status,state:JSON.parse(row.result||latest?.value||'null'),events:events(id)}
  }
  function exportLog(id){
    const path=join(root,id,'events.jsonl')
    writeFileSync(path+'.tmp',events(id).map(e=>JSON.stringify({id,...e})).join('\n')+'\n')
    renameSync(path+'.tmp',path)
  }
  async function processJob({id,job,status},ask,quality){
    const dir=join(root,id)
    mkdirSync(dir,{recursive:true})
    if(!db.prepare("UPDATE jobs SET status='running' WHERE id=? AND status IN ('queued','running')").run(id).changes)return
    const controller=new AbortController()
    const cancelled=()=>db.prepare('SELECT status FROM jobs WHERE id=?').get(id).status==='cancelled'
    const poll=setInterval(()=>{if(cancelled())controller.abort()},500)
    log(id,'omega',status==='running'?'recovered':'started')
    async function once(n,role,work,state){
      if(cancelled())throw Error('Cancelled')
      const prior=db.prepare('SELECT * FROM steps WHERE id=? AND n=?').get(id,n)
      if(prior?.value){log(id,role,'checkpoint restored');return JSON.parse(prior.value)}
      if(state.review?.approved&&role!=='pitcher')return state
      for(let attempt=(prior?.tries||0)+1;attempt<=3;attempt++){
        db.prepare('INSERT OR REPLACE INTO steps VALUES(?,?,?,NULL)').run(id,n,attempt)
        log(id,role,'attempt '+attempt)
        exportLog(id)
        try{
          const value=await work()
          if(cancelled())throw Error('Cancelled')
          db.prepare('UPDATE steps SET value=? WHERE id=? AND n=?').run(JSON.stringify(value),id,n)
          log(id,role,role==='reviewer'?(value.review.approved?'approved':'changes requested'):'completed')
          exportLog(id)
          return value
        }catch(e){
          if(cancelled())throw e
          const quota=e.message==='Tirion quota'
          const transient=e.message==='Tirion transient'
          if((quota||transient)&&attempt<3){
            const ms=(quota?60000:5000)*attempt
            log(id,role,(quota?'quota':'transient failure')+' backoff '+ms+' ms')
            exportLog(id)
            await delay(ms,null,{signal:controller.signal})
            log(id,role,'backoff ended')
            continue
          }
          log(id,role,quota?'quota exhausted':e.message.startsWith('Tirion failed')?'check Tirion login or quota':'attempt failed')
          if(quota||e.message.startsWith('Tirion failed')||e.message==='Tirion unavailable') throw e
        }
      }
      throw Error('Retry budget exhausted')
    }
    try{
      const note=(role,event)=>log(id,role,event)
      const hasScout=!!db.prepare('SELECT 1 FROM steps WHERE id=? AND n=0 AND value IS NOT NULL').get(id)
      const result=await run(JSON.parse(job),{dir,once,signal:controller.signal,note,hasScout,quality,
        prepare:url=>cache.prepare(url,note),profile:raw=>cache.profile(raw,note)},ask)
      if(cancelled())return
      writeFileSync(join(dir,'prototype.js'),result.build.code)
      writeFileSync(join(dir,'report.json'),JSON.stringify(result,null,2))
      const outcome=result.review.approved?'verified':'needs-work'
      if(!db.prepare("UPDATE jobs SET status=?,result=? WHERE id=? AND status='running'").run(outcome,JSON.stringify(result),id).changes)return
      log(id,'omega',outcome)
    } catch(e){
      if(cancelled())return
      db.prepare("UPDATE jobs SET status='blocked' WHERE id=?").run(id)
      log(id,'omega','blocked')
      throw e
    } finally {clearInterval(poll);exportLog(id)}
  }
async function drain(ask, concurrency = ask ? 1 : 2, quality = ask ? undefined : mainQuality) {
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 2) {
    throw new RangeError('concurrency must be 1 or 2')
  }
  const lock = new DatabaseSync(join(root, 'worker.sqlite'))
  try {
    lock.exec('BEGIN IMMEDIATE')
    let firstFailure
    let failed = false
    let halted = false
    while (!halted) {
      const rows = db.prepare("SELECT rowid AS queueRowid, * FROM jobs WHERE status IN ('running','queued')").all()
      if (!rows.length) break
      const ranked = rows.map(row => ({ row, priority: priority(JSON.parse(row.job)) }))
      ranked.sort((a, b) =>
        (a.row.status === 'running' ? 0 : 1) - (b.row.status === 'running' ? 0 : 1) ||
        b.priority - a.priority || a.row.queueRowid - b.row.queueRowid
      )
      const wave = ranked.slice(0, concurrency)
      const outcomes = await Promise.allSettled(wave.map(async ({ row }) => {
        try {
          await processJob(row, ask, quality)
        } catch (error) {
          if (!failed) {
            failed = true
            firstFailure = error
          }
          const status = db.prepare('SELECT status FROM jobs WHERE id=?').get(row.id)?.status
          const message = String(error?.message || '')
          if (status !== 'blocked' || message === 'Tirion quota' || message === 'Tirion unavailable' || message.startsWith('Tirion failed')) {
            halted = true
          }
          throw error
        }
      }))
      for (const outcome of outcomes) {
        if (outcome.status === 'rejected' && !failed) {
          failed = true
          firstFailure = outcome.reason
          halted = true
        }
      }
    }
    if (failed) throw firstFailure
  } finally {
    lock.close()
  }
}
  function cancel(id){
    if(!db.prepare("UPDATE jobs SET status='cancelled' WHERE id=? AND status IN ('queued','running')").run(id).changes)return false
    log(id,'omega','cancelled')
    mkdirSync(join(root,id),{recursive:true})
    exportLog(id)
    return true
  }
  function retry(id,{renew=false}={}){
    db.exec('BEGIN IMMEDIATE')
    try{
      const changed=db.prepare("UPDATE jobs SET status='queued' WHERE status IN ('blocked','cancelled') AND id=?").run(id).changes
      if(changed&&renew)db.prepare('UPDATE steps SET tries=0 WHERE id=? AND value IS NULL AND tries>=3').run(id)
      db.exec('COMMIT')
    }catch(e){
      db.exec('ROLLBACK')
      throw e
    }
  }
  const list=()=>db.prepare('SELECT id,status FROM jobs ORDER BY rowid DESC').all()
  const summaries=()=>db.prepare(
    "SELECT id,status,substr(json_extract(job,'$.description'),1,70) AS title,"+
    "json_extract(result,'$.opportunity.selected.score') AS score,"+
    "json_extract(result,'$.opportunity.selected.title') AS project,"+
    "(SELECT at FROM events WHERE events.id=jobs.id ORDER BY seq LIMIT 1) AS at FROM jobs"
  ).all()
  return {summaries,enqueue,snapshot,drain,retry,cancel,list,close:()=>db.close()}
}
