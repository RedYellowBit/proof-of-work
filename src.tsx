import {Dossier,Analysis} from './deliverables'
import {useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {ClockCounterClockwise,GearSix,ArrowLeft,ArrowRight} from '@phosphor-icons/react'
import {Prototype} from './prototype'
import {Activity,Report,Quality,download,downloadSource,saveTool,stamp,runName,roleLink} from './evidence'
import {Studio,examples} from './studio'
import {Seal} from './letter'
import './style.css'

type Data=any
const demo=__DEMO__, tabs=['Prototype','Research','Checks','Pitch','Activity','Report']
const previewRows=examples.map((j:Data)=>({title:j.title,project:j.state.opportunity?.selected?.title,score:j.state.opportunity?.selected?.score,id:j.id,status:j.status,at:j.events[0].at}))
async function post(path:'/jobs'|'/retry'|'/cancel'|'/preview'|'/assignment',data:object){
 if(demo)throw Error('Local functionality only')
 const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 if(!r.ok)throw Error('Request failed')
 return r.json()
}
function overview(jobs:Data[]){
 const ranked=jobs.filter(j=>j.status==='verified').sort((a,b)=>(b.score??-1)-(a.score??-1))
 const strongest=ranked.find(j=>j.score!=null)
 const rows=jobs.map(j=>[runName(j),j.status,j.project,j.score==null?'Unscored':'Idea score '+j.score,
  j.status==='verified'?'Review the checks and personalize your pitch.':j.status==='blocked'?'Check the event log before retrying.':j.status==='needs-work'?'Inspect failed checks before sharing.':'See Activity.'].filter(Boolean).join(' · '))
 return ['# Opportunity review',ranked.length+' verified of '+jobs.length,
   strongest?'Highest scoring verified idea · '+strongest.project+' · '+strongest.score+'/100':'No scored verified idea yet.',
   'Scores compare proposed projects. They do not predict hiring outcomes.',...rows].join('\n\n')
}
function History({jobs,open}:{jobs:Data[],open:(id:string)=>void}){
 const [q,search]=useState('')
 const matches=jobs.filter(j=>(runName(j)+j.status+j.id).toLowerCase().includes(q.toLowerCase()))
 return <><h1>{demo?'Example projects':'Your work'}</h1><input type="search" aria-label="Search history" placeholder="Search by role, status or run ID" value={q} onChange={e=>search(e.target.value)}/>
 {matches.length>0&&<div className="actions"><button onClick={()=>download("opportunities.txt",overview(matches))}>Download opportunity review ↓</button></div>}
 {matches.map(j=><button className="entry" key={j.id} onClick={()=>open(j.id)}><span><strong>{runName(j)}</strong><small>{stamp(j.at)} · {j.id.slice(0,8)}</small></span><span>{j.status}</span><ArrowRight/></button>)}
 {!matches.length&&<p>No matching assignments.</p>}</>
}
function Pitch({initial,s}:{initial:string,s:Data}){
 const [pitch,set]=useState(initial),[message,tell]=useState('')
 return <><label>Edit your introduction<textarea className="pitch" value={pitch} onChange={e=>{set(e.target.value);tell('')}}/></label>
 <div className="actions"><button className="accent" onClick={()=>download('pitch.txt',pitch)}>Download pitch ↓</button>
 <button onClick={async()=>{try{await navigator.clipboard.writeText(pitch);tell('Copied')}catch{tell('Select the text to copy it manually.')}}}>Copy pitch</button>
 <button onClick={()=>set(initial)}>Restore draft</button></div><small role="status">{message||'Edits stay here until you leave. Download to keep them. Nothing is sent.'}</small><Dossier state={s} pitch={pitch}/></>
}
function Research({s,id}:{s:Data,id:string}){
 const sample:Data=examples.find(j=>j.id===id)
 const notes=sample?.state??s
 return <><h2>The brief</h2><p>{notes?.scout?.brief?.slice(0,350)||'Scout is reading the brief.'}</p>
 {id===examples[0].id&&<a href={roleLink}>Domyn listing ↗</a>} {s?.source?.url&&<a href={s.source.url} rel="noreferrer" target="_blank"> Company website · {s.source.status} ↗</a>}
 <h2>The problem</h2><p>{notes?.plan?.problem?.slice(0,350)||'Waiting for a plan.'}</p><h2>What the tool does</h2><p>{notes?.plan?.contract?.slice(0,350)}</p>
 <Analysis state={s}/><details><summary>Full research and specification</summary><p>{s?.scout?.brief}</p>{s?.scout?.quotes?.length>0&&<p>{s.scout.quotes.join(' · ')}</p>}<pre>{s?.plan?.contract}</pre></details></>
}
function Work({job:j,tab,change,retry}:{job:Data,tab:string,change:(t:string)=>void,retry:()=>void}){
 const s=j.state,initial=s?.plan?.cases?.[0]?.input??s?.tests?.results?.[0]?.input
 const [message,tell]=useState('')
 const passed=s?.tests?.results?.filter((r:Data)=>r.passed).length
 return <><small>{j.status==='verified'?'✓ Verified prototype':j.status.replace('-',' ')} {demo?' · Sanitized example':''}</small>
 <h1 className="worktitle">{runName(j)}</h1>
 <div className="tabs">{tabs.map(t=><button key={t} aria-pressed={t===tab} onClick={()=>change(t)}>{t}</button>)}</div>
 {!demo&&['queued','running'].includes(j.status)&&<button onClick={()=>post('/cancel',{id:j.id}).then(()=>tell('Cancellation requested.')).catch(()=>tell('Could not cancel. Check the event log.'))}>Cancel assignment</button>}
 {message&&<p role="status">{message}</p>}
 {['cancelled','blocked'].includes(j.status)&&<p role="alert">The run stopped. Check Tirion sign-in and the event log. <button onClick={retry}>Retry within budget</button></p>}
 {j.status==='needs-work'&&<p role="alert">Reviewer requested more work. Check the findings before sharing.</p>}
 {tab==='Activity'&&<Activity job={j}/>}
 {tab==='Report'&&<><h1>The Morning Proof</h1><Report job={j}/></>}
 {tab==='Research'&&<Research s={s} id={j.id}/>}
 {tab==='Prototype'&&(s?.build?<><section className="sheet">
 <Prototype code={s.build.code} initial={initial} run={demo?undefined:async value=>(await post('/preview',{id:j.id,value})).output}/>
 <div className="actions"><button onClick={()=>saveTool(runName(j),s.build.code,initial).catch(()=>tell('Could not package the app.'))}>Download app ↓</button>
 <button onClick={()=>downloadSource(s)}>Source ZIP ↓</button><button onClick={()=>change('Pitch')}>Edit pitch →</button></div>
 <small role="status">{message||s.report?.limitations?.slice(0,260)}</small>
 <details><summary>Code and test input</summary><pre>{s.build.code}</pre><pre>{JSON.stringify(initial,null,2)}</pre></details></section></>:<Activity job={j}/>)}
 {tab==='Checks'&&<><h2>{s?.tests?passed+' / '+s.tests.results.length+' cases passed':'Testing pending'}</h2>
 {s?.tests?.results.map((r:Data,i:number)=><details key={i}><summary>{r.passed?'✓ Passed':'× Failed'} · Case {i+1}</summary><pre>{JSON.stringify(r,null,2)}</pre></details>)}
 {j.independent&&<details><summary>{j.independent.results.filter((r:Data)=>r.passed).length} / {j.independent.results.length} additional independent checks</summary><pre>{JSON.stringify(j.independent.results,null,2)}</pre></details>}
 <details><summary>Reviewer notes</summary><p>{s?.review?.findings||'Pending'}</p></details><h2>Repository health</h2>{s?.quality?.url?<a href={s.quality.url}>SonarQube on main · {s.quality.status} · {s.quality.open} open · {stamp(s.quality.at)} ↗</a>:<Quality/>}</>}
 {tab==='Pitch'&&(s?.report?<Pitch s={s} initial={s.report.pitch}/>:<p>Pitcher writes the draft after review.</p>)}</>
}
function App(){
 const [dark,theme]=useState(localStorage.theme==='dark'),[page,go]=useState('Studio'),[tab,change]=useState('Prototype')
 const [jobs,list]=useState<Data[]>(demo?previewRows:[]),[id,select]=useState(''),[snapshot,load]=useState<Data>(),[error,warn]=useState('')
 const [revision,refresh]=useState(0)
 const job=snapshot?.id===id?snapshot:null
 function navigate(next:string){go(next);warn('');window.scrollTo(0,0)}
 function open(key:string,building=false){
  select(key);load(examples.find(j=>j.id===key));change(building?'Activity':'Prototype');navigate('Work')
 }
 useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light';localStorage.theme=dark?'dark':'light'},[dark])
 useEffect(()=>{
  if(demo||!['History','Work'].includes(page))return
  let active=true
  async function sync(){
   try{
    if(page==='History'){
     const rows=await (await fetch('/jobs')).json()
     if(active)list(rows)
    }else{
     const data=await post('/assignment',{id})
     if(!active)return
     const sample:Data=examples.find(j=>j.id===id)
     if(sample?.verifiedAt&&!sample.independent&&sample.state.build.code===data.state?.build?.code){
      data.state.tests=sample.state.tests;data.verifiedAt=sample.verifiedAt;data.state.report.limitations=sample.state.report.limitations
     }
     load(data)
     if(!["running","queued"].includes(data.status))clearInterval(timer)
    }
    if(active)warn('')
   }catch{if(active&&!examples.some(x=>x.id===id))warn('Could not reach the studio. Restart npm start to resume.')}
  }
  void sync();const timer=setInterval(sync,4500)
  return ()=>{active=false;clearInterval(timer)}
 },[page,id,revision])
 return <><header><button className="brand" onClick={()=>navigate('Studio')}><Seal/>ProofOfWork</button>
 <nav><button onClick={()=>navigate('History')}><ClockCounterClockwise/>{demo?'Examples':'History'}</button><button aria-label="Settings" title="Settings" onClick={()=>navigate('Settings')}><GearSix/></button></nav></header>
 <main>{page!=='Studio'&&<button className="back" onClick={()=>navigate('Studio')}><ArrowLeft/> Studio</button>}
 {error&&<p role="alert">{error}</p>}
 {page==='Studio'&&<Studio open={open} start={async data=>open((await post('/jobs',data)).id,true)}/>}
 {page==='History'&&<History jobs={jobs} open={open}/>}
 {page==='Work'&&(job?<Work key={id} job={job} tab={tab} change={change} retry={()=>post('/retry',{id}).then(()=>refresh(x=>x+1)).catch(()=>warn('Retry unavailable'))}/>:<p role="status">Loading your assignment…</p>)}
 {page==='Settings'&&<><h1>Settings</h1><button onClick={()=>theme(!dark)}>{dark?'Light':'Dark'} mode</button>
 <h2>{demo?'Public demo':'Private workspace'}</h2><p>{demo?'Try three verified projects in your browser. Saved job briefs stay on your device. New projects require the local app.':'Submitted information goes to Tirion through your ChatGPT plan. Check your résumé for sensitive information before starting.'}</p>
 <a href="https://github.com/RedYellowBit/proof-of-work#setup">Setup instructions ↗</a><h2>Repository health</h2><Quality/>
 <p><a href="https://github.com/RedYellowBit/proof-of-work/blob/main/runs/public/morning.md">Overnight Morning Proof ↗</a> · <a href="https://github.com/RedYellowBit/proof-of-work/blob/main/docs/follow-up.md">Forecast comparison ↗</a> · <a href="https://github.com/RedYellowBit/proof-of-work/blob/main/docs/verification.md">Tirion and Omega evidence ↗</a></p></>}
 </main><footer>ProofOfWork <span>Independent career studio</span><a href="https://github.com/RedYellowBit/proof-of-work">GitHub ↗</a></footer></>
}
createRoot(document.getElementById('root')!).render(<App/>)
