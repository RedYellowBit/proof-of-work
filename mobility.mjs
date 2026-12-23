import { DatabaseSync } from 'node:sqlite'
import { mkdirSync,appendFileSync,readFileSync,writeFileSync,renameSync,existsSync } from 'node:fs'
import { setTimeout as pause } from 'node:timers/promises'
import { createOmega,agent,agentStep,defineWorkflow } from '@future-agi/omega-core'
import { execute } from './review.mjs'
import { open } from './store.mjs'
import { isDeepStrictEqual } from 'node:util'

const root='runs/shift'
mkdirSync(root,{recursive:true})
const url='https://gbfs.lyft.com/gbfs/1.1/bkn/en/station_status.json'
const db=new DatabaseSync(root+'/observations.sqlite')
const lease=new DatabaseSync(root+'/monitor-lock.sqlite')
lease.exec('BEGIN IMMEDIATE')
db.exec('CREATE TABLE IF NOT EXISTS observations(at INTEGER PRIMARY KEY,received INTEGER,stations TEXT,predictions TEXT,metrics TEXT)')
const queue=open(root)
const id=queue.list().findLast(row=>queue.snapshot(row.id).state?.plan?.contract?.includes('priorBikes'))?.id
if(!id)throw Error('Queue a station forecast assignment first')
const statePath=root+'/monitor.json'
const state=existsSync(statePath)?JSON.parse(readFileSync(statePath)):{started:Date.now(),next:0,errors:0,failures:0,duplicates:0,cycles:0}
function save(){
 writeFileSync(statePath+'.tmp',JSON.stringify(state,null,2))
 renameSync(statePath+'.tmp',statePath)
}
function log(role,event,extra={}){
 appendFileSync(root+'/mobility.jsonl',JSON.stringify({at:new Date().toISOString(),role,event,...extra})+'\n')
}
const choose=(at)=>db.prepare('SELECT * FROM observations WHERE at<=? AND at>=? ORDER BY at DESC LIMIT 1').get(at-900,at-1050)
async function scout(){
 const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(20000),headers:{'User-Agent':'ProofOfWork mobility evaluation'}})
 if(!response.ok)throw Error('Feed unavailable')
 const feed=await response.json()
 const at=Number(feed.last_updated)
 if(!Number.isSafeInteger(at)||!Array.isArray(feed.data?.stations))throw Error('Unexpected feed schema')
 const delay=Math.max(60,Number(feed.ttl)||60)*1000
 if(at<=(db.prepare('SELECT MAX(at) AS n FROM observations').get().n??0))return {unchanged:true,at,delay}
 const stations=Object.create(null)
 for(const row of feed.data.stations){
  const {station_id:key,num_bikes_available:b,num_docks_available:d}=row
  if(!row.is_installed||!row.is_renting||!row.is_returning||!Number.isInteger(b)||!Number.isInteger(d)||b<0||d<0||b+d===0)continue
  stations[key]=[b,d]
 }
 if(!Object.keys(stations).length)throw Error('Empty station snapshot')
 return {stations,at,delay,received:Date.now(),size:Object.keys(stations).length}
}
function architect(batch){
 if(batch.unchanged)return batch
 const past=choose(batch.at)
 const initial=past?JSON.parse(past.stations):null
 const keys=Object.keys(batch.stations).filter(k=>!initial||initial[k])
 const rows=keys.map(k=>{
  const [bikes,docks]=batch.stations[k]
  return {bikes,docks,priorBikes:initial?initial[k][0]:bikes}
 })
 return {...batch,keys,rows,past,baseline:!past}
}
async function reviewer(batch){
 if(batch.unchanged)return batch
 const {rows,keys,past,stations}=batch
 const job=queue.snapshot(id)
 const predictions={}
 const metrics={tested:0,resolved:0,hits:0,falseWarnings:0,missed:0,baseline:batch.baseline,job:job.status}
 if(job.status==='verified'){
  const flags=await execute(job.state.build.code,{stations:rows,buffer:1})
  const expected=rows.map(r=>Number(2*r.bikes<=r.priorBikes+1)+2*Number(r.docks+r.priorBikes<=r.bikes+1))
  if(!isDeepStrictEqual(flags,expected)){
   log('reviewer','independent reference mismatch',{inputTime:batch.at})
   state.failed=true
   throw Error('Mismatch')
  }
  metrics.tested=rows.length
  keys.forEach((key,i)=>{predictions[key]=flags[i]})
 }
 if(past){
  for(const [key,value] of Object.entries(JSON.parse(past.predictions))){
   if(!stations[key])continue
   const [b,d]=stations[key]
   const observed=Number(b===0)+2*Number(d===0)
   metrics.resolved++
   for(const bit of [1,2]){
    if(observed&bit){if(value&bit)metrics.hits++;else metrics.missed++}
    else if(value&bit)metrics.falseWarnings++
   }
  }
 }
 db.prepare('INSERT INTO observations VALUES(?,?,?,?,?)').run(batch.at,batch.received,JSON.stringify(stations),JSON.stringify(predictions),JSON.stringify(metrics))
 return {at:batch.at,delay:batch.delay,received:batch.received,size:batch.size,metrics}
}
const handlers={scout,architect,reviewer}
const agents=Object.keys(handlers).map(name=>agent({name,model:'mobility',instructions:'Process real GBFS station evidence for '+name}))
const graph=defineWorkflow({name:'Station warning field evaluation',steps:agents.map((a,i)=>agentStep('stage'+i,a))})
async function cycle(){
 let batch
 const provider={id:'mobility',supports:['text'],async generate({agent:{id:role}}){
  const began=Date.now()
  batch=await handlers[role](batch)
  const summary={sourceTime:batch.at,stations:batch.size,matched:batch.rows?.length,unchanged:!!batch.unchanged,metrics:batch.metrics,durationMs:Date.now()-began}
  if(!batch.unchanged||role==='scout')log(role,batch.unchanged?'source unchanged':'handoff',summary)
  return {content:JSON.stringify(summary)}
 }}
 const result=await createOmega({providers:[provider],agents}).runWorkflow(graph,'observe')
 if(result.status!=='succeeded')throw Error('Monitor workflow failed')
 if(batch.unchanged)state.duplicates++
 else{
  state.first??=batch.received
  state.last=batch.received
  state.cycles++
  state.lastMetrics=batch.metrics
  if(batch.metrics.tested)state.firstTest??=batch.received
  if(state.firstTest&&state.last-state.firstTest>=22500000)state.done=true
 }
 state.failures=0
 state.next=Date.now()+batch.delay
}
const alreadyClosed=state.done||state.failed
try{
 if(!state.done&&!state.failed)log('omega',state.cycles?'monitor resumed':'monitor started',{url,id})
 while(!state.done&&!state.failed){
  if(Date.now()-state.started>7*3600000){state.failed=true;log('omega','time budget reached');save();break}
  if(state.next>Date.now())await pause(state.next-Date.now())
  try{await cycle()}catch{
   state.errors++;state.failures++
   state.next=Date.now()+Math.min(600000,60000*2**(state.failures-1))
   log('omega','failed attempt',{retryAt:state.next,failures:state.failures})
   if(state.failures>=5)state.failed=true
  }
  save()
 }
 if(!alreadyClosed)log('omega',state.done?'observation complete':'monitor stopped')
}finally{queue.close();db.close();lease.close()}
