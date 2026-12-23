import {useState,useEffect,useRef} from 'react'
import {evaluate} from './runner.mjs'
import {DataLab,supportsTable} from './data-lab'
type Value=any
const metrics:Record<string,string>={tp:'Correct flags',fp:'False alarms',tn:'Correct clears',fn:'Missed flags',f1:'F1 score',precision:'Precision',recall:'Recall'}
function Editor({value,change,label}:{value:Value,change:(x:Value)=>void,label:string}){
  if(typeof value==='boolean')return <label><input type="checkbox" checked={value} onChange={e=>change(e.target.checked)}/>{label}</label>
  if(Array.isArray(value))return <div>{value.map((v,i)=><div className="row" key={i}><Editor label={label+' '+(i+1)} value={v} change={x=>change(value.with(i,x))}/><button aria-label={'Remove row '+(i+1)} disabled={value.length===1} onClick={()=>change(value.filter((_,j)=>j!==i))}>−</button></div>)}<button onClick={()=>change([...value,structuredClone(value.at(-1)??'')])}>+ Add row</button></div>
  if(value&&typeof value==='object')return <div className="fields">{Object.entries(value).map(([k,v])=><Editor key={k} label={k} value={v} change={x=>change({...value,[k]:x})}/>)}</div>
  return <label>{label.replaceAll('_',' ')}<input type={typeof value==='number'?'number':'text'} value={String(value??'')} onChange={e=>change(typeof value==='number'?Number(e.target.value):e.target.value)}/></label>
}
function Results({value}:{value:Value}){
  if(value===undefined)return null
  if(!value||typeof value!=='object')return <strong>{String(value)}</strong>
  if(Array.isArray(value))return value.length?value.map((v,i)=><div key={i}><Results value={v}/></div>):<span>None</span>
  return <dl className="metrics">{Object.entries(value).map(([key,v])=><div key={key}><dt>{metrics[key]??key.replace(/([A-Z])/g,' $1')}</dt><dd>{['recall','precision','f1'].includes(key)&&typeof v==='number'?(100*v).toFixed(1)+'%':<Results value={v}/>}</dd></div>)}</dl>
}
export function Prototype({code,initial,run}:{code:string,initial:Value,run?:(input:Value)=>Promise<Value>}){
  const [input,set]=useState(initial),[output,show]=useState<Value>(),[error,setError]=useState('')
  const revision=useRef(0)
  const financial=Array.isArray(initial?.rows)&&typeof initial.threshold==='number'&&initial.rows[0]?.score!==undefined
  async function calculate(){
    const token=++revision.current
    try{
      const value=await (run?run(input):evaluate(code,input))
      if(token===revision.current){show(value);setError('')}
    }
    catch{if(token!==revision.current)return;show(undefined);setError('Evaluation stopped. Check inputs or execution limits.')}
  }
  useEffect(()=>{void calculate()},[])
  function edit(value:Value){revision.current++;set(value);show(undefined);setError("")}
  const actions=<div className="actions"><button className="accent" onClick={calculate}>Run prototype ↗</button><button onClick={()=>edit(initial)}>Reset inputs</button></div>
  if(!financial&&supportsTable(initial)&&!initial.headings)return <div className="lab">
    <DataLab input={input} edit={edit} output={output} actions={actions}><Results value={output}/></DataLab>
    {error&&<p role="alert">{error}</p>}
  </div>
  const rows=financial?input.rows:[]
  return <div className="lab">
    {financial?<><h3>Risk flag evaluator</h3><p>Use synthetic labels and scores. A prediction at the threshold counts as a flag.</p>
      <label>Decision threshold · {input.threshold.toFixed(2)}<input aria-label="Decision threshold" type="range" min="0" max="1" step="0.01" value={input.threshold} onChange={e=>edit({...input,threshold:Number(e.target.value)})}/></label>
      <table><thead><tr><th>Actual label</th><th>Score</th><th>Decision</th><th aria-label="Edit"/></tr></thead><tbody>
      {rows.map((r:Value,i:number)=><tr key={i}><td><select aria-label={'Label '+(i+1)} value={r.actual} onChange={e=>edit({...input,rows:rows.with(i,{...r,actual:Number(e.target.value)})})}><option value={1}>Risk</option><option value={0}>Clear</option></select></td>
        <td><input aria-label={'Score '+(i+1)} type="number" min={0} max={1} step={0.01} value={r.score} onChange={e=>edit({...input,rows:rows.with(i,{...r,score:Number(e.target.value)})})}/></td>
        <td>{r.score>=input.threshold?(r.actual?'Flag':'False alarm'):(r.actual?'Miss':'Clear')}</td><td><button aria-label={'Remove row '+(i+1)} disabled={rows.length===1} onClick={()=>edit({...input,rows:rows.filter((_:Value,j:number)=>j!==i)})}>−</button></td></tr>)}</tbody></table>
      <button onClick={()=>edit({...input,rows:[...rows,{actual:1,score:0.5}]})}>+ Add row</button></>:<Editor label="Input" value={input} change={edit}/>}
    {actions}
    <div aria-live="polite">{error||(output?.skipped&&output?.blank?<div><h3>Outline review</h3>
    <p>{output.count} headings checked</p>
    <p>Skipped levels at positions · {output.skipped.join(', ')||'None'}</p>
    <p>Blank titles at positions · {output.blank.join(', ')||'None'}</p></div>:<Results value={output}/>)}</div>
  </div>
}
