import {useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import './style.css'
type Job={id:string,status:string}
type Study={checks:number,changes:number,checkedRuns:number,errors:number,firstObserved?:number,lastObserved?:number,failed?:boolean,done?:boolean,analyses:{assessment:string,limitations:string}[]}
type Snapshot=Job&{study?:Study,events:{at:string,role:string,event:string}[],morning?:string,state?:{
  scout?:{brief:string},source?:{status:string},plan?:{problem:string,contract:string,cases:{input:unknown}[]},
  build?:{code:string},tests?:{results:{passed:boolean,input:unknown,actual:unknown,expected:unknown,error?:string}[]},
  review?:{findings:string},report?:{pitch:string}}}
const pretty=(x:unknown)=>JSON.stringify(x,null,2)
async function api<T,>(path:string,data?:unknown):Promise<T>{
  const response=await fetch(path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
  if(!response.ok)throw Error('Check your input, company URL or prototype execution.')
  return response.json()
}
function Preview({job}:{job:Snapshot}){
  const [input,setInput]=useState(pretty(job.state?.plan?.cases[0]?.input))
  const [output,setOutput]=useState('')
  async function preview(){
    try{setOutput(pretty((await api<{output:unknown}>('/preview',{id:job.id,value:JSON.parse(input)})).output))}
    catch{setOutput('Check JSON syntax or prototype limits.')}
  }
  return <section><h2>Prototype</h2><p>{job.state?.plan?.contract}</p>
    <label>JSON input<textarea value={input} onChange={e=>setInput(e.target.value)}/></label>
    <button onClick={preview}>Run in isolation ↗</button><pre aria-live="polite">{output}</pre>
    <details><summary>Source code</summary><pre>{job.state?.build?.code}</pre></details></section>
}
function Observation({study}:{study:Study}){
  return <section><h2>Overnight validation <small>{study.failed?'Stopped':study.done?'Window closed':'Observing'}</small></h2>
    <p>Public Omega CI · {study.checks} snapshots · {study.changes} new or updated records · {study.errors} errors</p>
    {study.lastObserved&&study.firstObserved&&<p>{new Date(study.firstObserved).toLocaleString()} — {new Date(study.lastObserved).toLocaleString()}</p>}
    <p>{study.checkedRuns} records tested across overlapping snapshots. Observation time includes waiting for new data.</p>
    {study.analyses.map(a=><p key={a.assessment}>{a.assessment} {a.limitations}</p>)}
  </section>
}
function App(){
  const [jobs,setJobs]=useState<Job[]>([]),[id,select]=useState(''),[job,setJob]=useState<Snapshot>()
  const [error,setError]=useState(''),[busy,setBusy]=useState(false)
  useEffect(()=>{
    let active=true
    async function refresh(){
      try{
        const list=await api<Job[]>('/jobs')
        if(!active)return
        setJobs(list)
        if(!id&&list.length)select(list[0].id)
        else if(id){const next=await api<Snapshot>('/jobs/'+id);if(active)setJob(next)}
      }catch{if(active)setError('Worker dashboard unavailable. Check npm start.')}
    }
    refresh()
    const timer=setInterval(refresh,2500)
    return ()=>{active=false;clearInterval(timer)}
  },[id])
  async function submit(path:string,data:unknown){
    setBusy(true);setError('')
    try{select((await api<Job>(path,data)).id)}
    catch(e){setError(String(e))}
    finally{setBusy(false)}
  }
  const current=job?.id===id?job:undefined,s=current?.state
  return <main><header><strong><b>◒</b> ProofOfWork</strong><span>NIGHT SHIFT / LOCAL</span></header>
    <h1>Don’t just send a résumé.<br/><em>Send proof.</em></h1>
    <div className="grid"><aside><form onSubmit={e=>{e.preventDefault();submit('/jobs',Object.fromEntries(new FormData(e.currentTarget)))}}>
      <h2>New assignment</h2>
      <label>Job description<textarea name="description" required maxLength={12000} placeholder="Paste the role and requirements…"/></label>
      <label>Developer profile<textarea name="profile" required maxLength={12000} placeholder="Skills, projects and relevant experience…"/></label>
      <label>Public company page · optional<input type="url" name="url" placeholder="https://company.com"/></label>
      <p>Job, profile and page excerpts go to Tirion via ChatGPT. Leave out secrets.</p>
      <button disabled={busy}>Start assignment →</button>
      {error&&<p role="alert">{error}</p>}
    </form>{jobs.length>0&&<label>Run history<select value={id} onChange={e=>select(e.target.value)}>{jobs.map(j=><option key={j.id} value={j.id}>{j.id.slice(0,8)} · {j.status}</option>)}</select></label>}</aside>
    <article><section><h2>Agent timeline <small aria-live="polite">{current?.status}</small></h2>
      {!current&&<p>Submit a job to see research, checkpoints and test results here.</p>}
      <div className="events">{current?.events.slice().reverse().map((e,i)=><div key={e.at+i}><time>{new Date(e.at).toLocaleTimeString()}</time><strong>{e.role}</strong>{e.event}</div>)}</div>
      {current?.status==='blocked'&&<button onClick={()=>submit('/retry',{id})}>Retry within budget</button>}
    </section>
    {current?.study&&<Observation study={current.study}/>}
    {s?.scout&&<section><h2>{s.plan?.problem||'Scout brief'}</h2><p>{s.source?.status}</p><p>{s.scout.brief}</p></section>}
    {current&&s?.build&&<Preview key={id} job={current}/>}
    {s?.tests&&<section><h2>Acceptance tests</h2>{s.tests.results.map((r,i)=><details key={i}><summary>{r.passed?'✓ Pass':'× Fail'} · Case {i+1}</summary><pre>{pretty(r)}</pre></details>)}<p>{s.review?.findings}</p></section>}
    {current?.morning&&<section><h2>Morning report & pitch</h2><pre>{current.morning}</pre></section>}
    </article></div></main>
}
createRoot(document.getElementById('root')!).render(<App/>)
