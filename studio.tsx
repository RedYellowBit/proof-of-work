import {useRef,useState,useEffect} from 'react'
import {ArrowRight,GlobeSimple,GithubLogo,Paperclip,User,NotePencil,Code,PaperPlaneTilt,ArrowUpRight} from '@phosphor-icons/react'
import {Post} from './letter'
import {download} from './evidence'
import domyn from './examples/domyn.json'
import press from './examples/press.json'
import energy from './examples/energy.json'
export const examples=[domyn,press,energy]
const panels=['Skills','Company','Résumé','GitHub']
function validProfile(skills:string,github:string){
 return skills.length<=11000&&(!github||/^https:\/\/github\.com\/[\w-]+\/?$/i.test(github))
}
const icons=[User,GlobeSimple,Paperclip,GithubLogo]
const steps=[[NotePencil,'Paste the job','Include the work you want to show.'],[Code,'Build a sample','Five agents build, test and refine one idea.'],[PaperPlaneTilt,'Share your proof','Try the tool, edit your pitch and send it yourself.']] as const
export function Studio({open,start}:{open:(id:string)=>void,start:(data:object)=>Promise<void>}){
 const [tab,toggle]=useState(-1),[brief,write]=useState(''),[fields,set]=useState(['','','',''])
 const [saved,notify]=useState('')
 const picker=useRef<HTMLInputElement>(null)
 useEffect(()=>{try{localStorage.removeItem('proof-developer-v1')}catch{}},[])
 function save(){
  const skills=fields[0].trim(),github=fields[3].trim()
  if(!validProfile(skills,github)||(!skills&&!github)){notify('Add skills or a valid GitHub profile link first.');return}
  download('proof-profile.json',JSON.stringify({skills,github}),'application/json')
  notify('Profile downloaded. Résumé text stays out of this file.')
 }
 async function load(file:File){
  try{
   if(file.size>80000)throw Error()
   const {skills,github}=JSON.parse(await file.text())
   if(typeof skills!=='string'||typeof github!=='string'||!validProfile(skills,github))throw Error()
   set(old=>[skills,old[1],old[2],github])
   downloaded(false)
   notify('Profile loaded. Review your details before continuing.')
  }catch{notify('Choose a valid ProofOfWork profile file.')}
 }
 const [busy,wait]=useState(false),[error,warn]=useState(''),[ready,downloaded]=useState(false)
 function change(i:number,v:string){set(fields.map((value,n)=>i===n?v:value));downloaded(false)}
 async function submit(){
  warn('');downloaded(false)
  if(!brief.trim()){warn('Paste a job description first or try one of the examples.');return}
  const [skills,url,resume,github]=fields.map(s=>s.trim())
  if(url){try{const u=new URL(url);if(u.protocol!=='https:'||u.port||u.search||u.hash||u.username||u.password||!u.hostname.includes('.')||/^[\d.]+$/.test(u.hostname))throw Error()}catch{warn('Use a public HTTPS page without credentials, ports, queries or fragments.');toggle(1);return}}
  if(github&&!/^https:\/\/github\.com\/[\w-]+\/?$/i.test(github)){warn('Use a profile URL such as https://github.com/yourname');toggle(3);return}
  const profile=[skills,resume,github].filter(Boolean).join('\n')||'No background supplied. Describe this prototype only. Do not claim qualifications.'
  if(profile.length>12000){warn('Keep your background under 12,000 characters.');return}
  const data={description:brief.trim(),profile,url}
  if(__DEMO__){download('assignment.json',JSON.stringify(data,null,2),'application/json');downloaded(true);return}
  wait(true)
  try{await start(data)}catch{warn('Could not start. Check that the local worker is running and try again.')}finally{wait(false)}
 }
 return <>
 <div className="intro"><div><h1>Don’t just send a résumé.<br/><i>Send proof.</i></h1>
 <p>Turn a job description into a small working project and a pitch you can make your own.</p></div><Post/></div>
 <form className="letter" onSubmit={e=>{e.preventDefault();void submit()}}>
 <div className="between"><label htmlFor="job">Job description</label><small>{brief.length.toLocaleString()} / 12,000</small></div>
 <textarea id="job" maxLength={12000} value={brief} onChange={e=>{write(e.target.value);downloaded(false)}} placeholder="Paste the role, responsibilities and requirements here…"/>
 <div className="options">{panels.map((name,i)=>{const Icon=icons[i];return <button type="button" key={name} aria-pressed={tab===i} onClick={()=>toggle(tab===i?-1:i)}><Icon size={17}/>{name}{fields[i]?' ✓':''}</button>})}</div>
 {tab>=0&&<div className="optional"><label>{['Your skills and projects','Public company website','Résumé text · remove private details','GitHub profile link · included as supplied'][tab]}
 {tab===0||tab===2?<textarea maxLength={11000} placeholder={tab?'Paste only the sections you want to use':'For example, React, Python and an email triage project'} value={fields[tab]} onChange={e=>change(tab,e.target.value)}/>:<input value={fields[tab]} placeholder={tab===1?'https://company.com/':'https://github.com/yourname'} onChange={e=>change(tab,e.target.value)}/>}</label></div>}
 {tab>=0&&tab!==1&&<><small>Optional · save skills and GitHub to a private file. Résumé text is excluded.</small>
 <div className="actions"><button type="button" onClick={save}>Save profile</button>
 <button type="button" onClick={()=>picker.current?.click()}>Load profile</button>
 <input hidden ref={picker} type="file" accept=".json" aria-label="Profile file" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void load(file)}}/></div></>}
 {saved&&<small role="status">{saved}</small>}
 <div className="between foot"><small>{__DEMO__?'Public demo · Save a brief here. New builds run locally.':'Local build · Tirion uses your ChatGPT plan. Omit secrets.'}</small>
 <button type="submit" className="accent" disabled={busy}>{busy?'Starting…':__DEMO__?'Save job brief':'Build my proof'} <ArrowRight/></button></div>
 {error&&<p role="alert">{error}</p>}
 {ready&&<div role="status">Saved to your device. From the <a href="https://github.com/RedYellowBit/proof-of-work#setup">local project</a>, run <code>node worker.mjs path/to/assignment.json</code> with your downloaded file.</div>}
 </form>
 <div className="quick">Try an example <button onClick={()=>open(domyn.id)}>AI research intern ↗</button><button onClick={()=>open(press.id)}>Accessibility intern ↗</button><button onClick={()=>open(energy.id)}>Energy dashboard ↗</button></div>
 <div className="steps" id="steps">{steps.map(([Icon,title,note],i)=><div key={title}><Icon weight="duotone" size={30}/><small>0{i+1}</small><h3>{title}</h3><p>{note}</p></div>)}</div>
 <div className="feature" id="examples"><div><small>FROM THE STUDIO / DOMYN SpA</small><h2>Which risks slip through?</h2><p>Move a classifier’s threshold and see what it misses. Tested on synthetic predictions for an AI research internship brief.</p><button onClick={()=>open(domyn.id)}>Try the evaluator <ArrowUpRight/></button></div>
 <div className="sample"><strong>First test · threshold 0.50</strong>{['precision','recall','f1'].map(k=>{const v=(domyn.state.tests.results[0].actual as unknown as Record<string,number>)[k];return <div key={k}>{k}<meter min={0} max={1} value={v}/>{(100*v).toFixed(1)}%</div>})}<small>{domyn.state.tests.results.length} checks passed</small></div></div></>
}
