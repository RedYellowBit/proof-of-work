import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const first='runs/4e703b4ac0db7271218c28895b7e1ec88e47d66093fd6f628cfdfacc42c15bf9/night'
const folders=[first,'runs/experiment']
const output='runs/submission'
mkdirSync(output,{recursive:true})
const minutes=ms=>(ms/60000).toFixed(1)
const iso=ms=>new Date(ms).toISOString()
function snapshot(folder){
  const state=read(join(folder,'state.json'))
  const lines=readFileSync(join(folder,'events.jsonl'),'utf8').trim().split('\n')
  const events=lines.map(line=>JSON.parse(line))
  const original=folder===first
  const label=original?'Rolling CI snapshots':'Prospective forecast'
  const observations=events.filter(e=>e.event===(original?'public workflow observation':'observation'))
  if(!observations.length)throw Error('No observations to report')
  const times=observations.map(e=>Date.parse(e.at))
  const maxGap=times.slice(1).reduce((m,t,i)=>Math.max(m,t-times[i]),0)
  const duration=times.at(-1)-times[0]
  const measured=events.reduce((n,e)=>n+(e.durationMs??0),0)
  const report=[label,
    'First observation '+iso(times[0]),'Latest observation '+iso(times.at(-1)),
    minutes(duration)+' minutes elapsed including scheduled waits. Longest interval between observations '+minutes(maxGap)+' minutes.',
    observations.length+' observations. '+(state.errors??state.failures)+' errors. '+events.filter(e=>e.event==='recovered').length+' restart events.',
    state.failed?'Study stopped after errors.':state.done?'Observation window closed.':'Study in progress.']
  if(original){
    const tests=events.filter(e=>e.event==='differential test')
    report.push(tests.filter(e=>e.passed).length+' successful snapshot comparisons, '+tests.filter(e=>!e.passed).length+' failures. '+state.checkedRuns+' records across overlapping snapshots. Unchanged snapshots did not trigger tests.')
    report.push('The worker does not separately measure its active time.')
  }else{
    report.push(state.labels.length+' predictions scored after resolution, '+Object.keys(state.pending).length+' pending. '+observations.filter(o=>o.labels?.length).length+' batches added outcomes.')
    report.push(measured+' ms measured inside stages, including network waits. Other time includes scheduled waits and overhead.')
    if(state.live)report.push('True positives '+state.live.tp+', false positives '+state.live.fp+', true negatives '+state.live.tn+', false negatives '+state.live.fn+'. No inference about finance.')
  }
  const log=events.map(e=>({study:label,at:e.at,role:e.role,event:e.event,durationMs:e.durationMs,changed:e.changes?.length,passed:e.passed,records:e.records??e.events,forecasts:e.predictions?.length,labels:e.labels?.length,gaps:e.gaps}))
  return {log,report,finished:state.done||state.failed}
}
function exportEvidence(){
  const studies=folders.map(snapshot)
  const gate=read('quality.json')
  const jobs=['domyn','press'].map(name=>read('examples/'+name+'.json'))
  const log=studies.flatMap(s=>s.log)
  const report=['# The Morning Proof','Generated '+iso(Date.now()),'']
  for(const j of jobs){
    const name=j.id.startsWith('8062')?'University press outline checker':'Domyn risk flag evaluator'
    const passed=j.state.tests.results.filter(r=>r.passed).length
    report.push('## '+name,passed+' of '+j.state.tests.results.length+' independent checks passed at '+j.verifiedAt+'.',
      'Assignment events from '+j.events[0].at+' to '+j.events.at(-1).at+'. Includes model and network waiting.',
      j.state.report.limitations,'')
    for(const e of j.events)log.push({study:name,...e})
  }
  for(const s of studies)report.push('## '+s.report.join('\n\n'),'')
  report.push('## Repository checks',gate.url,'Main gate '+gate.status+' as measured '+gate.at+'.',...Object.entries(gate.measures).map(([name,value])=>name+' '+value),
    '','## Next steps','Review event gaps, check gate freshness, approve any sharing manually and record the recovery demo. Elapsed duration does not establish six hours of continuous work.',
    '','[Try the examples](https://redyellowbit.github.io/proof-of-work/) · [Source and checks](https://github.com/RedYellowBit/proof-of-work)')
  writeFileSync(join(output,'morning.md'),report.join('\n')+'\n')
  writeFileSync(join(output,'evidence.jsonl'),log.sort((a,b)=>a.at.localeCompare(b.at)).map(e=>JSON.stringify(e)).join('\n')+'\n')
  console.log(iso(Date.now()),log.length,'recorded events')
  return studies.every(s=>s.finished)
}
const deadline=Date.now()+7*3600000
while(folders.every(f=>existsSync(join(f,'state.json')))){
  if(exportEvidence()||!process.argv.includes('--follow')||Date.now()>deadline)break
  await sleep(300000)
}
