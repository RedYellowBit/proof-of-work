import {useState} from 'react'
import quality from './quality.json'
import {strToU8,zipSync} from 'fflate'
export const roleLink='https://www.linkedin.com/jobs/view/ai-engineering-and-research-intern-at-domyn-4440447395'
type Data=any
export const stamp=(v:string)=>v?new Date(v).toLocaleString():'Pending'
export function runName(j:Data){
 if(j.id.startsWith('a23c829b'))return 'Domyn · AI Engineering and Research Intern'
 if(j.id.startsWith('806289d2'))return 'University press · Accessibility intern'
 if(j.id.startsWith('4e703b4a'))return 'Night Shift · log analyzer (demo)'
 return j.title||j.state?.job?.description?.slice(0,65)||j.id.slice(0,8)
}
export function download(name:string,text:BlobPart,type='text/plain'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}))
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
export function downloadSource(state:Data){
 const files=zipSync({
   'prototype.js':strToU8(state.build.code),
   'tests.json':strToU8(JSON.stringify(state.tests?.results??[],null,2)),
   'README.txt':strToU8('Generated JavaScript function and measured test evidence. Treat the source as untrusted. Use Download app in ProofOfWork for an isolated interactive build. Review test inputs for private data before sharing.')
 })
 download('proof-source.zip',new Uint8Array(files),'application/zip')
}
export async function saveTool(title:string,code:string,initial:Data){
 download('proof.html',await toolHTML(title,code,initial),'text/html')
}
export async function toolHTML(title:string,code:string,initial:Data){
 const payload=JSON.stringify({title,code,initial}).replaceAll('<','\\u003c')
 const js=await fetch('./portable.js')
 if(!js.ok)throw Error()
 const css=Array.from(document.styleSheets).flatMap(s=>Array.from(s.cssRules).filter(r=>r.type!==CSSRule.FONT_FACE_RULE).map(r=>r.cssText)).join('')
 const bundle=(await js.text()).replace(/<\/script/gi,'<\\/script')
 return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' \'wasm-unsafe-eval\'; style-src \'unsafe-inline\'"><title>ProofOfWork</title><style>'+css+'</style><div id="root"></div><script type="application/json" id="payload">'+payload+'</script><script>'+bundle+'</script>'
}
const intent:Record<string,string>={scout:'Read the role and sources',architect:'Choose a problem and test cases',builder:'Write a working sample',reviewer:'Run tests and check the code',pitcher:'Draft the pitch and report'}
const roles=['scout','architect','builder','reviewer','pitcher']
function experimentText(x:Data){
  const status=x.failed?'Stopped':x.done?'Completed':'Collecting outcomes'
  return [status+' · '+stamp(x.firstObserved)+' — '+stamp(x.lastObserved),
    x.cycles+' observations · '+x.pending+' pending · '+x.labels+' labeled · '+x.failures+' failed cycles',
    x.live?'Prospective recall '+x.live.recall+' · precision '+x.live.precision+' · F1 '+x.live.f1:'Metrics pending completed predictions.',
    'Public CI outcomes exercise the evaluator. They provide no evidence of financial accuracy. Sampling time includes waits.',
    x.reports[0]?.summary].filter(Boolean).join('\n')
}
function stages(j:Data){
 return roles.map(role=>({role,steps:j.events.filter((e:Data)=>e.role===role)}))
}
export function Quality(){
 return <div><strong>SonarQube · {quality.status==='OK'?'Passed':quality.status}</strong> {quality.url&&<a href={quality.url}>Main analysis ↗</a>}<small>Snapshot · {stamp(quality.at)}</small>
 <p>{Object.entries(quality.measures).filter(([k])=>k!=='ncloc').map(([k,v])=>v+(k==='duplicated_lines_density'?'% duplication':' '+k.replaceAll('_',' '))).join(' · ')}</p>
 {!('coverage' in quality.measures)&&<small>Coverage was not reported.</small>}</div>
}
export function Activity({job,compact=false}:{job:Data,compact?:boolean}){
 const study=job.study
 const finished=stages(job).filter(({steps})=>['approved','completed'].includes(steps.at(-1)?.event)).length
 const latest=job.events.at(-1)
 return <section><h2>{finished} of 5 stages complete</h2>
 <p role="status">{job.status==='running'?intent[latest.role]||'Passing work to the next agent':job.status==='queued'?'Waiting for a worker. You can close this tab.':job.status==='verified'?'Ready to try. Open the prototype and check the results.':job.status}</p>
 <div className="pipeline">{stages(job).map(({role,steps})=><div key={role} className={['approved','completed'].includes(steps.at(-1)?.event)?'complete':''}><strong>{role}</strong><small>{intent[role]}</small><small>{steps.at(-1)?.event||'Pending'}</small></div>)}</div>
 {!compact&&<>{study&&<><h3>Overnight observation</h3><p>{study.checks} snapshots · {study.changes} changed records · {study.checkedRuns} records across overlapping tests · {study.errors} errors</p><p>{stamp(study.firstObserved)} — {stamp(study.lastObserved)}</p><p>{study.failed?'Stopped':study.done?'Closed':'Sampling every three minutes. Unchanged data skips tests.'}</p></>}
 {job.experiment&&<><h3>Prospective validation</h3><pre>{experimentText(job.experiment)}</pre></>}
 <details><summary>Handoffs and recovery</summary>{job.events.map((e:Data,i:number)=><div key={i} className="event"><time>{stamp(e.at)}</time><b>{e.role}</b>{e.event}</div>)}
 </details><details><summary>Technical event log</summary><pre>{JSON.stringify(job.events,null,2)}</pre></details></>}</section>
}
export function Report({job:j}:{job:Data}){
 const [message,setMessage]=useState('')
 const s=j.state, events=j.events, first=events[0].at,last=events.at(-1).at
 const count=(value:string)=>events.filter((e:Data)=>e.event===value).length
 const tests=s?.tests?.results??[]
 const elapsed=Math.round((Date.parse(last)-Date.parse(first))/1000)
 const repairs=events.filter((e:Data)=>e.role==='builder'&&e.event==='completed').length-1
 const measuredWait=events.filter((e:Data)=>e.event==='started').length===1&&count('queued')===1?Math.max(0,Date.parse(events.find((e:Data)=>e.event==='started').at)-Date.parse(first)):null
 const sections=[
 ['Queue wait',measuredWait===null?'Not separately measured':measuredWait+' ms before worker start. Model and network waits are included in stage times.'],
 ['Assignment',runName(j)+' · '+j.status],
 ['Run window',stamp(first)+' — '+stamp(last)+' · '+elapsed+' seconds between events, including waits.'],
 ['Contributions',stages(j).map(({role,steps})=>role+' · '+(steps.at(-1)?.event??'pending')).join('\n')],
 ['Prototype',s?.build?(j.id.startsWith('a23c829b')?'Risk flag evaluator · synthetic data':s.plan.problem):'Pending'],
 ['Verification',tests.length?tests.filter((r:Data)=>r.passed).length+' of '+tests.length+' cases passed. '+(j.verifiedAt?'Independent replay '+stamp(j.verifiedAt):''):'Pending'],
 ['Corrections',count('changes requested')+' change requests · '+Math.max(0,repairs)+' revisions · '+(count('attempt failed')+count('check Tirion login or quota'))+' failed attempts · '+count('recovered')+' recoveries'],
 ['Repository quality',s?.quality?['Main branch',s.quality.status,s.quality.url,s.quality.at].filter(Boolean).join(' · '):quality.status+' '+quality.url+' '+Object.entries(quality.measures).map(([k,v])=>k+' '+v).join(', ')],
 ['Limitations',s?.report?.limitations??'Report pending.'],
 ['Pending approvals','No applications or messages sent. Sharing requires your review.'],
 ['Next action',j.status==='verified'?'Review the hiring pitch before sharing.':j.status==='blocked'?'Inspect the event log and resolve the blocker.':'Check the latest review before sharing.'],
 ['Evidence',[s?.source?.url,j.id.startsWith('a23c829b')?roleLink:'','https://github.com/RedYellowBit/proof-of-work',j.id].filter(Boolean).join('\n')]
 ]
 if(s?.opportunity?.selected)sections.splice(5,0,['Project choice',s.opportunity.selected.title+' · '+s.opportunity.complexity+' · evidence score '+s.opportunity.confidence+'/100. '+s.opportunity.selected.benefit])
 if(j.study)sections.splice(6,0,['Overnight study',j.study.checks+' snapshots · '+j.study.checkedRuns+' overlapping records tested · '+j.study.errors+' errors. Observation includes idle time. '+(j.study.analyses[0]?.assessment??'')])
 if(j.experiment)sections.splice(6,0,['Prospective study',experimentText(j.experiment)])
 const text=['The Morning Proof',...sections.map(([k,v])=>k+'\n'+v)].join('\n\n')
 return <><div className="actions"><button onClick={()=>window.print()}>Print / PDF</button><button onClick={()=>download('morning-proof.txt',text)}>Download ↓</button><button onClick={()=>navigator.clipboard.writeText(text).then(()=>setMessage('Copied')).catch(()=>setMessage('Use Download instead'))}>Copy report</button>{message}</div>
 <section className="paper"><small>FIELD NOTES / {stamp(first)}</small><h2>{runName(j)}</h2>{sections.map(([k,v])=><div className="line" key={k}><h3>{k}</h3><div>{k==='Repository quality'?<Quality/>:String(v).split('\n').map((line,i)=><p key={i}>{line.startsWith('https://')?<a href={line}>{line}</a>:line}</p>)}</div></div>)}</section></>
}
