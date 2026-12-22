import {readFileSync,writeFileSync,mkdirSync,renameSync,appendFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {setTimeout as sleep} from 'node:timers/promises'
import {isDeepStrictEqual} from 'node:util'
import {agent,agentStep,defineWorkflow,createOmega} from '@future-agi/omega-core'
import {execute} from './review.mjs'
import {forecast} from './forecast.mjs'
import {tirion} from './model.mjs'

const {state:{build}}=JSON.parse(readFileSync('examples/domyn.json'))
const dir='runs/experiment'
mkdirSync(dir,{recursive:true})
const db=new DatabaseSync(dir+'/lease.sqlite')
db.exec('BEGIN IMMEDIATE')
const file=dir+'/state.json'
function restore(){
  try{return JSON.parse(readFileSync(file))}catch(e){
    if(e.code!=='ENOENT')throw e
    return {started:Date.now(),next:0,cycles:0,failures:0,history:[],pending:{},labels:[],seen:{},threshold:0.5,reports:[]}
  }
}
const state=restore()
const log=(role,event,details={})=>appendFileSync(dir+'/events.jsonl',JSON.stringify({at:new Date().toISOString(),role,event,...details})+'\n')
function save(){
  writeFileSync(file+'.tmp',JSON.stringify(state))
  renameSync(file+'.tmp',file)
}
async function collect(){
  const records=[]
  for(const repo of ['future-agi/omega','tirioncode/tirion']){
    const response=await fetch('https://api.github.com/repos/'+repo+'/actions/runs?per_page=100',{signal:AbortSignal.timeout(15000),headers:{'User-Agent':'ProofOfWork-Experiment'}})
    if(!response.ok)throw Error('GitHub HTTP '+response.status)
    const {workflow_runs:runs}=await response.json()
    for(const r of runs){
      if(state.seen[r.id])continue
      records.push({id:String(r.id),workflowId:repo+'/'+r.workflow_id,updated:r.updated_at,status:r.status,conclusion:r.conclusion})
    }
  }
  return {records}
}
function label({records}){
  const labeled=[],resolved=[],predictions=[]
  const prior=state.history.slice()
  for(const r of records.sort((a,b)=>a.updated.localeCompare(b.updated))){
    if(r.status!=='completed')continue
    resolved.push(r.id)
    if(!['failure','success'].includes(r.conclusion))continue
    const actual=Number(r.conclusion==='failure')
    const item={workflowId:r.workflowId,actual,id:r.id,observedAt:Date.now()}
    prior.push(item)
    if(state.pending[r.id])labeled.push({...state.pending[r.id],...item})
  }
  for(const r of records){
    if(r.status==='completed'||state.pending[r.id])continue
    const score=forecast(prior,r.workflowId)
    if(!Number.isFinite(score)||score<0||score>1)throw Error('Invalid prediction')
    predictions.push({id:r.id,workflowId:r.workflowId,score,threshold:state.threshold,predictedAt:Date.now()})
  }
  return {predictions,resolved,labeled,history:prior}
}
function expected(rows,threshold){
  const actual=rows.filter(r=>r.actual===1)
  const positives=rows.filter(r=>r.score>=threshold)
  const tp=actual.filter(r=>r.score>=threshold).length
  const fp=positives.length-tp,fn=actual.length-tp,tn=rows.length-tp-fp-fn
  function rounded(n,d){return d?Math.round(n*10000/d)/10000:0}
  return {tp,fp,tn,fn,precision:rounded(tp,positives.length),recall:rounded(tp,actual.length),f1:rounded(2*tp,positives.length+actual.length)}
}
async function measure(batch){
  if(!batch.labeled.length)return batch
  const all=state.labels.concat(batch.labeled)
  const rows=all.map(({score,actual})=>({score,actual}))
  const observed=all.map(({score,threshold,actual})=>({score:Number(score>=threshold),actual}))
  const comparisons=[]
  for(const threshold of [0.05,0.1,0.2,0.35,0.5,0.75]){
    const result=await execute(build.code,{threshold,rows})
    if(!isDeepStrictEqual(result,expected(rows,threshold)))throw Error('Reference mismatch')
    comparisons.push({threshold,...result})
  }
  const live=await execute(build.code,{threshold:0.5,rows:observed})
  if(!isDeepStrictEqual(live,expected(observed,0.5)))throw Error('Prospective mismatch')
  const best=comparisons.toSorted((a,b)=>b.f1-a.f1||b.threshold-a.threshold)[0]
  return {...batch,live,comparisons,nextThreshold:rows.length>=20&&best.tp>=2?best.threshold:state.threshold}
}
const functions={scout:collect,architect:label,reviewer:measure}
const agents=Object.keys(functions).map(name=>agent({name,model:'study',instructions:'Run the prospective CI experiment stage '+name}))
const graph=defineWorkflow({name:'Prospective CI benchmark',steps:agents.map((a,i)=>agentStep('stage'+i,a))})
async function cycle(){
  let batch
  const provider={id:'study',supports:['text'],async generate({agent}){
    const at=Date.now()
    batch=await functions[agent.id](batch)
    log(agent.id,'stage returned',{durationMs:Date.now()-at,records:batch.records?.length,newPredictions:batch.predictions?.length,newLabels:batch.labeled?.length})
    return {content:JSON.stringify({stage:agent.id,cycle:state.cycles})}
  }}
  const result=await createOmega({providers:[provider],agents}).runWorkflow(graph,'begin')
  if(result.status!=='succeeded')throw Error('Workflow error')
  for(const p of batch.predictions)state.pending[p.id]=p
  for(const id of batch.resolved){delete state.pending[id];state.seen[id]=true}
  state.history=batch.history
  state.labels.push(...batch.labeled)
  if(batch.live){
    state.threshold=batch.nextThreshold
    state.live=batch.live
    state.comparisons=batch.comparisons
  }
  log('omega','observation',{predictions:batch.predictions,labels:batch.labeled,live:batch.live,comparisons:batch.comparisons,nextThreshold:batch.nextThreshold})
  state.cycles++
  state.lastObserved=Date.now()
  state.firstObserved??=state.lastObserved
  state.next=state.lastObserved+4*60000
  state.consecutive=0
  save()
}
async function main(){
  if(state.done||state.failed)return
  log('omega',state.cycles?'recovered':'started')
  while(!state.done&&!state.failed){
    await sleep(Math.max(0,state.next-Date.now()))
    try{
      await cycle()
      if(state.lastObserved-state.firstObserved>=6.25*3600000){
        state.done=true
        save()
        const {cycles,failures,live,firstObserved,lastObserved}=state
        const report=await tirion('Return JSON {summary,limitations} on a prospective CI failure classification experiment that exercised an evaluator on nonfinancial data. Only pending runs scored before resolution count, cancellations excluded, counts are not continuous agent labor. No financial conclusions. '+JSON.stringify({cycles,failures,live,firstObserved,lastObserved,labels:state.labels.length}),dir+'/pitcher')
        state.reports.push(report)
        log('pitcher','study summary created')
        save()
      }
    }catch{
      state.failures++
      state.consecutive=(state.consecutive||0)+1
      state.next=Date.now()+4*60000
      if(state.consecutive>=3)state.failed=true
      log('omega','failed cycle',{consecutive:state.consecutive})
      save()
    }
  }
}
try{await main()}finally{db.close()}
