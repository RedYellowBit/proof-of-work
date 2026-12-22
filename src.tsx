import {useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {Prototype} from './prototype'
import example from './examples/domyn.json'
import {Activity,Report,Quality,download,saveTool,stamp,runName,roleLink} from './evidence'
import './style.css'
type Data=any
const demo=__DEMO__, primary=example.id
const nav=['Overview','New assignment','Workspace','Activity','Reports','History']
const tabs=['Research','Problem','Prototype','Verification','Pitch']
async function api(path:string,body?:Data){
 if(!['/jobs','/retry','/preview'].includes(path)&&!/^\/jobs\/[a-f0-9]{64}$/.test(path))throw Error('Invalid assignment')
 const r=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 if(!r.ok)throw Error('Request failed. Check the job, profile and public HTTPS address.')
 return r.json()
}
function List({jobs,choose,search=false}:{jobs:Data[],choose:(id:string)=>void,search?:boolean}){
 const [q,query]=useState('')
 const matches=jobs.filter(j=>(runName(j)+j.status+j.id).toLowerCase().includes(q.toLowerCase()))
 return <section>{search&&<input aria-label="Search history" placeholder="Search by role, status or run ID" value={q} onChange={e=>query(e.target.value)}/>}
 {matches.map(j=><button className="entry" key={j.id} onClick={()=>choose(j.id)}>
 <span className="mark">{runName(j).slice(0,1)}</span><span><strong>{runName(j)}</strong><small>{stamp(j.at)} · {j.id.slice(0,8)}</small></span><span className="tag">{j.status}</span>↗</button>)}
 {!matches.length&&<p>No matching assignments.</p>}</section>
}
function Form({created}:{created:(id:string)=>void}){
 const [error,show]=useState(''),[busy,setBusy]=useState(false)
 if(demo)return <section><h2>Run a private assignment locally</h2><p>This public edition only runs the sanitized Domyn example. Your résumé and credentials belong on your machine.</p><a href="https://github.com/RedYellowBit/proof-of-work#setup">Local setup ↗</a></section>
 return <form onSubmit={async e=>{
  e.preventDefault();setBusy(true);show('')
  try{const job=await api('/jobs',Object.fromEntries(new FormData(e.currentTarget)));created(job.id)}
  catch(e){show(String(e))}finally{setBusy(false)}
 }}>
 <h2>What should the prototype demonstrate?</h2>
 <label>Role and job description<textarea required maxLength={12000} name="description" placeholder="Example: ML intern evaluating classifiers on structured data. Explore missed risk flags."/></label>
 <label>Skills and relevant projects<textarea required maxLength={12000} name="profile" placeholder="Example: Python, React, a support ticket classifier. Include only claims you can back up."/></label>
 <label>Company page · optional<input type="url" name="url" pattern="https://.+" placeholder="https://www.domyn.com/"/></label>
 <p>Public HTTPS only, without queries or credentials. Tirion sends this brief and the page excerpt to ChatGPT. Omit sensitive information. No applications are sent.</p>
 <button type="submit" className="accent" disabled={busy}>Start assignment →</button><p role="alert">{error}</p></form>
}
function Workspace({job,tab,setTab}:{job:Data,tab:string,setTab:(s:string)=>void}){
 const s=job.state,dom=job.id===primary
 const input=s?.plan?.cases?.[0]?.input??s?.tests?.results[0]?.input
 const [notice,tell]=useState('')
 const pitch=s?.report?.pitch
 return <><h2>{runName(job)}</h2><div className="tabs">{tabs.map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</div>
 {tab==='Research'&&<section><h3>Role evidence</h3>{dom?<><p>AI Engineering and Research Intern · Python, structured financial data, experiments and model evaluation.</p><a href={roleLink}>Public job listing ↗</a><p>Domyn describes traceable decisions in regulated workflows. The experiment below is an independent proposal.</p></>:<p>{s?.scout?.brief.slice(0,320)||'Waiting for Scout.'}</p>}
 {s?.source?.url&&<a href={s.source.url} target="_blank" rel="noreferrer">Company page · {s.source.status} ↗</a>}
 <details><summary>Full Scout notes</summary><p>{s?.scout?.brief}</p></details></section>}
 {tab==='Problem'&&<section><h3>What breaks?</h3><p>{dom?example.state.plan.problem:s?.plan?.problem||'Waiting for Architect.'}</p><h3>Experiment</h3><p>{dom?example.state.plan.contract:s?.plan?.contract?.slice(0,380)}</p><details><summary>Full contract</summary><p>{s?.plan?.contract}</p></details></section>}
 {tab==='Prototype'&&(s?.build?<section><Prototype code={s.build.code} initial={input} run={demo?undefined:async value=>(await api('/preview',{id:job.id,value})).output}/>
 <div className="actions"><button onClick={()=>saveTool(runName(job),s.build.code,input).catch(()=>tell('Could not package the offline tool.'))}>Download app ↓</button><button onClick={()=>download('prototype.js',s.build.code)}>Source ↓</button></div><small>{notice}</small>
 <details><summary>Source and technical input</summary><pre>{s.build.code}</pre><pre>{JSON.stringify(input,null,2)}</pre></details></section>:<p>Waiting for Builder.</p>)}
 {tab==='Verification'&&<section><Quality/><h3>Prototype cases</h3>
 {s?.tests?.results?.map((r:Data,i:number)=><details key={i}><summary>{r.passed?'✓ Pass':'× Failed'} · {dom&&i>=6?'Independent':'Acceptance'} {i+1}</summary><pre>{JSON.stringify(r,null,2)}</pre></details>)??'Pending review'}
 <details><summary>Reviewer notes</summary><p>{s?.review?.findings}</p></details></section>}
 {tab==='Pitch'&&<section><h3>Hiring pitch</h3><p>{pitch||'Waiting for Pitcher.'}</p>{pitch&&<><button onClick={()=>download('pitch.txt',pitch)}>Download pitch ↓</button><h3>Limitations</h3><p>{s.report.limitations}</p></>}</section>}</>
}
function App(){
 const [dark,theme]=useState(localStorage.theme==='dark')
 const [page,go]=useState('Overview'),[tab,setTab]=useState('Prototype')
 const [jobs,list]=useState<Data[]>(demo?[{...example,at:example.events[0].at}]:[])
 const [id,select]=useState(primary),[snapshot,load]=useState<Data>(demo?example:null),[error,warn]=useState('')
 useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light';localStorage.theme=dark?'dark':'light'},[dark])
 useEffect(()=>{
  if(demo)return
  let valid=true
  async function sync(){
   try{
    const rows=await api('/jobs')
    const next=rows.find((j:Data)=>j.id===id)??rows[0]
    const data=next?await api('/jobs/'+next.id):null
    if(!valid)return
    list(rows);warn('')
    if(next&&next.id!==id)select(next.id)
    if(data?.id===primary&&data.state?.build?.code===example.state.build.code){
     data.state.tests=example.state.tests;data.verifiedAt=example.verifiedAt
     data.state.report.limitations=example.state.report.limitations
    }
    load(data)
   }catch{if(valid)warn('Local service unavailable. Run npm start and reload.')}
  }
  void sync();const timer=setInterval(sync,4000)
  return ()=>{valid=false;clearInterval(timer)}
 },[id])
 const job=snapshot?.id===id?snapshot:null
 function choose(key:string){select(key);setTab('Prototype');go('Workspace')}
 const results=job?.state?.tests?.results??[]
 return <div className="shell"><aside><div className="brand"><b>↳</b> ProofOfWork</div><nav>{nav.map((p,i)=><button key={p} aria-current={page===p?'page':undefined} onClick={()=>go(p)}><span>{['◫','＋','⌘','↯','▤','◷'][i]}</span>{p}</button>)}</nav>
 <button className="theme" onClick={()=>theme(!dark)}>{dark?'☼ Light':'◐ Dark'} mode</button></aside>
 <main><header><span>ProofOfWork / {page}</span><small>{demo?'Public demo · sanitized':'Local workspace'}</small></header>
 {error&&<p role="alert">{error}</p>}
 {page==='Overview'?<>
 <div className="headline"><div><h1>Don’t just send a résumé.<br/>Send proof<span>.</span></h1><p>Turn a role into a working experiment and a pitch you can defend.</p></div><button className="accent" onClick={()=>go(demo?'Workspace':'New assignment')}>{demo?'Try prototype ↗':'+ New assignment'}</button></div>
 {job&&<section className="feature"><small>{id===primary?'CASE STUDY / DOMYN SpA':'SELECTED ASSIGNMENT'}</small><h2>{id===primary?'Where do risk flags slip through?':runName(job)}</h2>
 <p>{id===primary?'Move the decision threshold on synthetic predictions. Compare missed risks, false alarms and recall.':job.state?.plan?.problem?.slice(0,180)}</p>
 <div className="actions"><button className="accent" onClick={()=>choose(id)}>Open prototype ↗</button><button onClick={()=>go('Reports')}>Read morning proof</button></div></section>}
 <div className="numbers"><div><small>Assignments</small><strong>{jobs.length}</strong></div><div><small>Verified runs</small><strong>{jobs.filter(j=>j.status==='verified').length}</strong></div><div><small>Selected tests</small><strong>{results.length?results.filter((r:Data)=>r.passed).length+' / '+results.length:'Pending'}</strong></div></div>
 <h2>Recent assignments</h2><List jobs={jobs.slice(0,5)} choose={choose}/>{job&&<Activity job={job} compact/>}</>:<h1>{page==='Reports'?'The Morning Proof':page}</h1>}
 {page==='New assignment'&&<Form created={key=>{select(key);go('Activity')}}/>}
 {page==='History'&&<List jobs={jobs} choose={choose} search/>}
 {['Workspace','Activity','Reports'].includes(page)&&<>
 {jobs.length>1&&<select aria-label="Current assignment" value={id} onChange={e=>select(e.target.value)}>{jobs.map(j=><option key={j.id} value={j.id}>{runName(j)}</option>)}</select>}
 {!demo&&job?.status==='blocked'&&<button onClick={()=>api('/retry',{id}).catch(()=>warn('Retry unavailable'))}>Retry within budget</button>}
 {!job?<p>{jobs.length?'Loading assignment…':'Start a new assignment to see results.'}</p>:<>
 {page==='Workspace'&&<Workspace key={id} job={job} tab={tab} setTab={setTab}/>}
 {page==='Activity'&&<Activity job={job}/>}
 {page==='Reports'&&<Report job={job}/>}</>}</>}
 </main></div>
}
createRoot(document.getElementById('root')!).render(<App/>)
