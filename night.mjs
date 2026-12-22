import {agent,agentStep,defineWorkflow,createOmega} from '@future-agi/omega-core'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,writeFileSync,renameSync,mkdirSync,existsSync,appendFileSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {isDeepStrictEqual} from 'node:util'
import {execute} from './review.mjs'
import {oracle} from './oracle.mjs'
import {tirion} from './model.mjs'

const id=process.argv[2]
if(!/^[a-f0-9]{64}$/.test(id))throw Error('Supply verified log analyzer run ID')
const dir='runs/'+id+'/night'
const demo=JSON.parse(readFileSync('runs/'+id+'/report.json'))
if(!demo.review.approved||!demo.tests.passed)throw Error('Needs verified build')
mkdirSync(dir,{recursive:true})
const lock=new DatabaseSync(dir+'/lease.sqlite')
lock.exec('BEGIN IMMEDIATE')
const file=dir+'/state.json'
const source='https://api.github.com/repos/future-agi/omega/actions/runs?per_page=100'
const load=()=>JSON.parse(readFileSync(file))
const state=existsSync(file)?load():{source,start:Date.now(),next:0,checks:0,changes:0,errors:0,checkedRuns:0,analyses:[],seen:{}}
function save(){
  writeFileSync(file+'.tmp',JSON.stringify(state,null,2))
  renameSync(file+'.tmp',file)
}
function log(role,event,data={}){
  appendFileSync(dir+'/events.jsonl',JSON.stringify({at:new Date().toISOString(),role,event,...data})+'\n')
}
const agents=['scout','reviewer','pitcher'].map(name=>agent({name,instructions:{
  scout:'Observe public Omega CI state transitions',
  reviewer:'Differentially validate new activity against the independent reference',
  pitcher:'Report measured outcomes, failures and evidence gaps'
}[name],model:'evidence'}))
async function scout(){
  const r=await fetch(source,{headers:{'User-Agent':'ProofOfWork-NightShift'},signal:AbortSignal.timeout(20000)})
  if(!r.ok)throw Error('GitHub HTTP '+r.status)
  const runs=(await r.json()).workflow_runs.map(x=>({id:String(x.id),atMs:Date.parse(x.updated_at),status:x.status,conclusion:x.conclusion}))
  if(!runs.length||runs.some(x=>!Number.isSafeInteger(x.atMs)))throw Error('Invalid source')
  const changes=runs.filter(x=>!isDeepStrictEqual(state.seen[x.id],x))
  log('scout','public workflow observation',{count:runs.length,changes})
  return {runs,changes:changes.length}
}
async function compare({runs,changes}){
  const input={gapThresholdMs:300000,events:runs.map(({id,atMs})=>({id,atMs,kind:'activity'}))}
  const expected=oracle(input)
  const actual=await execute(demo.build.code,input)
  const passed=isDeepStrictEqual(actual,expected)
  log('reviewer','differential test',{changes,passed,events:runs.length,gaps:expected.gaps.length})
  if(!passed){
    writeFileSync(dir+'/counterexample.json',JSON.stringify({input,expected,actual}))
    state.failed=true
    save()
    throw Error('Differential failure')
  }
  return {gaps:expected.gaps.length,passed}
}
async function summarize(summary){
  const report=await tirion('Return JSON {"assessment":"...","limitations":"..."} for a hiring reviewer. Summarize only these measurements of a prototype tested on GitHub Actions rolling snapshots. Counts overlap. Distinguish observation window, active work and missing evidence. Never claim continuous labor or qualification. '+JSON.stringify(summary),dir+'/pitcher')
  if(typeof report.assessment!=='string'||typeof report.limitations!=='string')throw Error('Invalid summary')
  return report
}
async function flow(indices,input){
  const provider={id:'evidence',supports:['text'],async generate({agent,messages}){
    const raw=JSON.parse(messages.at(-1).content)
    const data=raw.agentId?JSON.parse(raw.content):raw
    const output=await ({scout,reviewer:compare,pitcher:summarize}[agent.id])(data)
    return {content:JSON.stringify(output)}
  }}
  const graph=defineWorkflow({name:'Field study',steps:indices.map(i=>agentStep('study'+i,agents[i]))})
  const result=await createOmega({agents,providers:[provider]}).runWorkflow(graph,JSON.stringify(input))
  if(result.status!=='succeeded')throw Error('Omega study step failed')
  return JSON.parse(result.output)
}
async function observe(){
  const sample=await flow([0],{})
  if(sample.changes){
    const result=await flow([1],sample)
    state.checkedRuns+=sample.runs.length
    state.changes+=sample.changes
    state.lastGaps=result.gaps
    state.seen=Object.fromEntries(sample.runs.map(x=>[x.id,x]))
    state.lastValidated=Date.now()
  }
  state.firstObserved??=Date.now()
  state.lastObserved=Date.now()
  state.checks++
  state.next=Date.now()+180000
  state.consecutive=0
  save()
}
async function main(){
  if(state.done||state.failed)return
  log('omega',existsSync(file)?'recovered':'started',{source})
  save()
  while(!state.done&&!state.failed){
    await sleep(Math.max(0,state.next-Date.now()))
    try{
      await observe()
      const {firstObserved,lastObserved,checks,changes,errors,checkedRuns}=state
      if(lastObserved-firstObserved>=6.25*3600000){
        state.done=true
        const summary={firstObserved,lastObserved,checks,changes,errors,checkedRuns}
        log('omega','observation window closed',summary)
        save()
        const report=await flow([2],summary)
        state.analyses.push(report)
        log('pitcher','summary saved')
        save()
      }
    }catch(e){
      state.errors++
      state.consecutive=(state.consecutive||0)+1
      log('omega','error',{message:e.message.slice(0,100)})
      state.next=Date.now()+180000
      if(state.consecutive>=3)state.failed=true
      save()
    }
  }
}
try{await main()}finally{lock.close()}
