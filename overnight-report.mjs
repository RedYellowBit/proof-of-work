import {readFileSync,writeFileSync,renameSync,mkdirSync,readdirSync,existsSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {review} from './review.mjs'
const out='runs/morning',root='runs/shift'
mkdirSync(out,{recursive:true})
const get=(file,otherwise={})=>{try{return JSON.parse(readFileSync(file,'utf8'))}catch{return otherwise}}
const events=file=>{
 if(!existsSync(file))return []
 return readFileSync(file,'utf8').trim().split('\n').flatMap(line=>{try{return [JSON.parse(line)]}catch{return []}})
}
const date=t=>t?new Date(t).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',hour12:false})+' IST':'pending'
const seconds=t=>(t/1000).toFixed(1)+' s'
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
function save(name,data){
 const path=out+'/'+name
 writeFileSync(path+'.new',data)
 renameSync(path+'.new',path)
}
const evidenceFile='evidence.jsonl'
const checked=new Map()
async function publish(){
 const lines=[],evidence=[]
 const now=Date.now()
 const heading=s=>lines.push('## '+s)
 const ids=existsSync(root)?readdirSync(root).filter(id=>/^[a-f0-9]{64}$/.test(id)):[]
 lines.push('Updated '+date(now)+'. Times below include model and network waits.')
 const recovery=events(root+'/recovery.jsonl')
 for(const row of recovery)evidence.push({at:row.at,event:row.event,role:row.role,pid:row.pid,signal:row.signal})
 const assignments=[]
 for(const id of ids){
  const folder=root+'/'+id
  const records=events(folder+'/events.jsonl')
  const job=get(folder+'/report.json')
  const name=job.plan?.contract?.includes('priorBikes')?'Station availability warnings':job.plan?.contract?.includes('tickets')?'Support queue prioritizer':'Assignment '+id.slice(0,8)
  const terminal=records.at(-1)
  const start=Date.parse(records[0]?.at)
  const end=Date.parse(terminal?.at)
  heading(name)
  const finished=['verified','needs-work','cancelled','blocked'].includes(terminal?.event)
  assignments.push(finished)
  lines.push('Start '+date(start)+' · '+(finished?'End ':'Latest event ')+date(end)+' · '+(terminal?.event??'No recorded status'))
  const first=records.find(e=>e.event==='started')
  if(first)lines.push('Queue wait '+seconds(Date.parse(first.at)-start)+' · assignment span '+seconds(end-start))
  if(job.build){
   if(!checked.has(id))checked.set(id,await review(job.build.code,job.plan.cases))
   const tests=checked.get(id).results
   lines.push(tests.filter(t=>t.passed).length+' / '+tests.length+' cases passed on independent replay. '+(job.review.approved?'Reviewer approved.':'Review remains open.'))
   if(job.source?.url)lines.push('Research '+job.source.status+' · '+new URL(job.source.url).origin)
  }
  for(const role of ['scout','architect','builder','reviewer','pitcher']){
   const sequence=records.filter(e=>e.role===role).map(e=>e.event)
   lines.push(role+' · '+(sequence.join(' → ')||'pending'))
  }
  for(const {at,role,event} of records)evidence.push({at,role,event,assignment:id.slice(0,8)})
 }
 const night=readdirSync('runs').find(name=>existsSync('runs/'+name+'/night/state.json'))
 const scopes=[['Live station evaluation',root+'/monitor.json',root+'/mobility.jsonl'],['CI snapshots','runs/'+night+'/night/state.json','runs/'+night+'/night/events.jsonl'],['Prospective CI forecasts','runs/experiment/state.json','runs/experiment/events.jsonl']]
 let complete=true
 for(const [name,path,log] of scopes){
  const state=get(path),rows=events(log)
  const start=rows[0]?.at,end=rows.at(-1)?.at
  const duration=end?Date.parse(end)-Date.parse(start):0
  const measured=rows.reduce((n,e)=>n+(e.durationMs||0),0)
  const stopped=Boolean(state.done||state.failed)
  if(!stopped)complete=false
  heading(name)
  lines.push('Start '+date(start)+' · '+(stopped?'End ':'Last event ')+date(end))
  lines.push((state.failed?'Stopped with errors':state.done?'Window closed':!end||now-Date.parse(end)>720000?'No recent activity; check worker':'Observing')+' · '+(duration/60000).toFixed(1)+' min elapsed · '+(state.errors??state.failures??0)+' errors')
  if(measured)lines.push('Recorded stage duration '+seconds(measured)+' including I/O. Scheduled waits and unmeasured overhead '+seconds(Math.max(0,duration-measured))+'.')
  else lines.push('Active time and waiting time were not measured separately.')
  if(path===root+'/monitor.json'){
   const tests=rows.filter(e=>e.metrics?.tested)
   const total=k=>tests.reduce((n,e)=>n+e.metrics[k],0)
   lines.push(tests.length+' tested updates · '+total('tested')+' station predictions checked against a separate calculation · '+total('resolved')+' earlier forecasts compared with later observations.')
   lines.push('Initial 15 minutes use a flat baseline. Empty or full alerts matched '+total('hits')+' times. False warnings '+total('falseWarnings')+' · missed events '+total('missed')+'. Repeated stations overlap.')
   lines.push('Unchanged updates '+(state.duplicates??0)+' · first measured prototype batch '+date(state.firstTest))
  }else if(state.labels)lines.push(state.labels.length+' resolved predictions · '+Object.keys(state.pending).length+' pending. These are CI outcomes, not financial results.')
  else lines.push(rows.filter(e=>e.event==='differential test'&&e.passed).length+' snapshot comparisons passed. Unchanged snapshots skipped tests.')
  for(const e of rows)evidence.push({study:name,at:e.at,role:e.role,event:e.event,durationMs:e.durationMs,metrics:e.metrics,changes:e.changes?.length,newLabels:e.newLabels,passed:e.passed,retryAt:e.retryAt})
 }
 const gate=get('quality.json')
 heading('Repository quality')
 lines.push('SonarQube main · '+gate.status+' measured '+date(gate.at)+'. '+Object.entries(gate.measures||{}).map(([k,v])=>k+' '+v).join(' · '))
 lines.push('18 initial findings. Fixes included Git executable lookup, request validation, HTML parsing and workflow downloads. Omega confirmed the Tirion lookup fix was closed. Coverage was not supplied.')
 heading('Qualification and next actions')
 lines.push('Six hours of continuous productive work are not established. Observation intervals overlap and include waiting. Review the evidence and any errors before submitting.')
 lines.push('Check the current main gate, try both tools and review pitches manually. No application or post was sent.')
 const urls=['https://redyellowbit.github.io/proof-of-work/','https://github.com/RedYellowBit/proof-of-work','https://sonarcloud.io/dashboard?id=RedYellowBit_proof-of-work','https://citibikenyc.com/system-data']
 save(evidenceFile,evidence.sort((a,b)=>String(a.at).localeCompare(b.at)).map(e=>JSON.stringify(e)).join('\n')+'\n')
 save('morning.md',['# The Morning Proof',...lines,...urls].join('\n\n')+'\n')
 const html=lines.map(l=>l.startsWith('## ')?'<h2>'+escape(l.slice(3))+'</h2>':'<p>'+escape(l)+'</p>').join('')
 save('morning.html','<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>The Morning Proof</title><style>body{background:#f8f4e9;color:#24241e;max-width:740px;padding:5%;margin:auto;font:16px/1.5 system-ui}h1,h2{font-family:Georgia,serif}h1{font-size:38px}h2,a{color:#a23d25}h2{border-top:1px solid #d6cebb;padding-top:16px;break-after:avoid}p{margin:.55em 0;overflow-wrap:anywhere}@media print{body{background:white}nav{display:none}}</style><h1>The Morning Proof</h1><nav><a download href="morning.md">Download report</a> · <a download href="evidence.jsonl">Download evidence</a></nav>'+html+urls.map(url=>'<p><a href="'+url+'">'+url+'</a></p>').join(''))
 return complete&&assignments.length>0&&assignments.every(Boolean)
}
const until=Date.now()+7.25*3600000
do{
 try{
  const done=await publish()
  console.log(new Date().toISOString(),done?'final report':'snapshot')
  if(done)break
 }catch{console.error(new Date().toISOString(),'Report snapshot failed. Previous files retained.')}
 if(!process.argv.includes('--follow'))break
 await sleep(60000)
}while(Date.now()<until)
