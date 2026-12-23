import {useState} from 'react'
import {strToU8,zipSync} from 'fflate'
import {download,toolHTML} from './evidence'

type Data=any
const list=(value:Data):string[]=>Array.isArray(value)?value.filter((x:Data)=>typeof x==='string'):[]
const text=(value:Data,fallback='Not available')=>typeof value==='string'&&value.trim()?value:fallback
const bullets=(items:string[])=>items.length?items.map(x=>'- '+x).join('\n'):'- Not evidenced or not available.'
function notesFor(s:Data){
 const o=s?.opportunity, results=Array.isArray(s?.tests?.results)?s.tests.results:[], iterations=Array.isArray(s?.iterations)?s.iterations:[]
 const checks=results.length?`${results.filter((r:Data)=>r?.passed===true).length} of ${results.length} recorded cases passed.`:'No measured test results available.'
 const iterationText=iterations.length?`${iterations.length} recorded iteration(s), ${iterations.filter((i:Data)=>i?.approved===true).length} approved.`:'No iteration evidence available.'
 const questions=list(o?.requirements).map(r=>`How would you evaluate and improve this solution against this requirement — ${r}?`)
 questions.push("What might the recorded cases miss?", "Which inputs should be rejected before running this tool?")
 return `# Application package notes\n\n## Employer problem\n${text(s?.plan?.problem)}\n\n## Solution\n${text(s?.plan?.contract)}\n\n## Architecture and verification\nThe prototype is a Tirion-generated function intended for an isolated QuickJS runtime. A browser form passes values into the sandbox and renders returned data. Recorded checks appear below. Treat generated code as untrusted and verify these claims against the actual run.\n\n## Profile overlap\n${bullets(list(o?.matched))}\n\n## Skills not evidenced / gaps\n${bullets(list(o?.gaps))}\n\n## Measured checks\n${checks}\n${iterationText}\n\n## Interview questions\n${bullets(questions)}\n\n## Limitations\n${text(s?.report?.limitations,'No limitations were recorded. Review the prototype and evidence before sharing.')}\n\n## Future improvements\n- Validate the solution against real user needs and representative cases.\n- Address the recorded gaps and expand verification before deployment.\n`
}
export function Dossier({state:s,pitch}:{state:any,pitch:string}){
 const [notes,setNotes]=useState(()=>notesFor(s)),[message,setMessage]=useState('')
 async function packageFiles(){
  try{
   const results=Array.isArray(s?.tests?.results)?s.tests.results:[]
   const readme='Application package\n\nReview every file and remove sensitive information before sharing. Prototype code and test data are untrusted and may contain private information. Do not execute generated code on the host.\n\nTo reproduce the preview, open proof.html in a modern browser offline. Enter a test input from tests.json and compare the recorded result. Recorded tests are evidence of those cases only, not a security or correctness guarantee.\n'
   const html=await toolHTML(s.opportunity?.selected?.title||'ProofOfWork',s.build.code,s.plan?.cases?.[0]?.input??results[0]?.input)
   const files=zipSync({'proof.html':strToU8(html),'pitch.txt':strToU8(pitch),'notes.md':strToU8(notes),'prototype.js':strToU8(typeof s?.build?.code==='string'?s.build.code:''),'tests.json':strToU8(JSON.stringify(results,null,2)),'README.txt':strToU8(readme)})
   download('application-package.zip',new Uint8Array(files),'application/zip')
   setMessage('Package prepared. Review its contents before sharing.')
  }catch{setMessage('Could not prepare the package.')}
 }
 return <><details><summary>Application package</summary><label>Edit Markdown notes<textarea className="pitch" value={notes} onChange={e=>setNotes(e.target.value)}/></label><small>Edits stay in this view. Review all content for sensitive information before sharing.</small></details><div className="actions"><button onClick={packageFiles}>Download application package ↓</button></div><small role="status">{message}</small></>
}
export function Analysis({state:s}:{state:any}){
 const o=s?.opportunity, ideas=Array.isArray(o?.ideas)?o.ideas:[], score=(v:Data)=>typeof v==='number'&&Number.isFinite(v)?String(v):'Not available'
 if(!o)return null
 return <section><h2>Project analysis</h2><p>{text(o.reason,'No selection rationale recorded.')}</p><p>Selected: {text(o.selected?.title,'None recorded')} · Complexity: {text(o.complexity)} · Evidence confidence: {score(o.confidence)}</p><small>Confidence is a heuristic based on available evidence, not a calibrated probability or proof of skill. Missing or incomplete evidence can affect both confidence and scores.</small><h3>Requirements</h3>{list(o.requirements).length?<ul>{list(o.requirements).map((x,i)=><li key={i}>{x}</li>)}</ul>:<p>None recorded.</p>}<h3>Matches</h3>{list(o.matched).length?<ul>{list(o.matched).map((x,i)=><li key={i}>{x}</li>)}</ul>:<p>None recorded.</p>}<h3>Unconfirmed skills</h3>{list(o.gaps).length?<ul>{list(o.gaps).map((x,i)=><li key={i}>{x}</li>)}</ul>:<p>None recorded.</p>}<h3>Scored project choices</h3>{ideas.length?ideas.map((idea:Data,i:number)=><details key={i}><summary>{text(idea?.title,'Untitled choice')} · Score {score(idea?.score)}</summary><p>{text(idea?.kind)} · {text(idea?.benefit)}</p><p>Requirement: {text(idea?.requirement)}</p><p>Relevance: {score(idea?.scores?.relevance)} · Feasibility: {score(idea?.scores?.feasibility)} · Usefulness: {score(idea?.scores?.usefulness)} · Differentiation: {score(idea?.scores?.differentiation)}</p></details>):<p>No scored choices recorded.</p>}</section>
}
