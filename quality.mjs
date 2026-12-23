const org='redyellowbit'
const request=async(path,params)=>{
  const url=new URL('https://sonarcloud.io/api/'+path)
  url.search=new URLSearchParams(params)
  const r=await fetch(url,{signal:AbortSignal.timeout(8000)})
  if(!r.ok)throw Error(path+' HTTP '+r.status)
  return r.json()
}
const metrics='bugs,vulnerabilities,security_hotspots,code_smells,duplicated_lines_density,coverage,ncloc'
export async function inspect(){
  const {components}=await request('components/search',{organization:org,qualifiers:'TRK',ps:100})
  const project=components.find(p=>p.key.toLowerCase()==='redyellowbit_proof-of-work'||p.name.toLowerCase()==='proof-of-work')
  if(!project)throw Error('No public proof-of-work project in redyellowbit')
  const key=project.key
  const {branches}=await request('project_branches/list',{project:key})
  const main=branches.find(b=>b.isMain&&b.name==='main')
  if(!main?.analysisDate)throw Error('No analysis of main')
  const [gate,measures,issues]=await Promise.all([
    request('qualitygates/project_status',{projectKey:key,branch:'main'}),
    request('measures/component',{component:key,metricKeys:metrics,branch:'main'}),
    request('issues/search',{componentKeys:key,resolved:'false',branch:'main',ps:100})])
  const summary={url:'https://sonarcloud.io/dashboard?id='+encodeURIComponent(key),status:gate.projectStatus.status,
    at:main.analysisDate,measures:Object.fromEntries(measures.component.measures.map(m=>[m.metric,m.value])),conditions:gate.projectStatus.conditions}
  return {summary,issues:issues.issues.map(i=>({key:i.key,path:i.component.slice(key.length+1),line:i.line,rule:i.rule,message:i.message}))}
}

let pending, expires=0
export function mainQuality(){
  if(!pending || Date.now()>=expires){
    expires=Date.now()+300000
    pending=inspect().then(({summary,issues})=>({
      status:summary.status,at:summary.at,url:summary.url,open:issues.length
    })).catch(()=>{expires=Date.now()+30000;return {status:'unavailable'}})
  }
  return pending
}
