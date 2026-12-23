import {createServer} from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {open} from './store.mjs'
import {execute} from './review.mjs'
import {morning} from './morning.mjs'

const host='127.0.0.1:4188'
const queue=open()
const shift=existsSync('runs/shift/queue.sqlite')?open('runs/shift'):null
let child,failures=0
function supervise(){
  if(child||failures>=3||!queue.list().some(j=>['running','queued'].includes(j.status)))return
  child=spawn(process.execPath,['worker.mjs'],{windowsHide:true,stdio:'inherit'})
  child.on('exit',code=>{
    child=null
    failures=code===0?0:failures+1
  })
}
setInterval(supervise,5000)
supervise()
async function body(req){
  const origin=new URL(req.headers.origin)
  if(origin.host!==host||origin.protocol!=='http:'||req.headers['content-type']!=='application/json')throw Error()
  let data=''
  req.setEncoding('utf8')
  for await(const chunk of req){data+=chunk;if(data.length>50000)throw Error()}
  return JSON.parse(data)
}
function lookup(id){
  if(!/^[a-f0-9]{64}$/.test(id))throw Error()
  const job=queue.snapshot(id)??shift?.snapshot(id)
  if(!job)throw Error()
  return job
}
function assignment(id){
  const job=lookup(id)
        const file='runs/'+job.id+'/night/state.json'
        const study=existsSync(file)?JSON.parse(readFileSync(file)):undefined
        if(study)delete study.seen
        let experiment
        if(job.id==='a23c829b923085f1bb4d7d9f30fe0980152767205173ac4eac5552220b0b6046'&&existsSync('runs/experiment/state.json')){
          const {firstObserved,lastObserved,cycles,failures,live,labels,pending,reports,done,failed}=JSON.parse(readFileSync('runs/experiment/state.json'))
          experiment={firstObserved,lastObserved,cycles,failures,live,labels:labels.length,pending:Object.keys(pending).length,reports,done,failed}
        }
          return {...job,study,experiment,morning:job.state?.report?morning(job.state,job.events):null}
}
createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'")
  res.setHeader('Content-Type','application/json')
  const send=data=>res.end(JSON.stringify(data))
  try{
    if(req.headers.host!==host)throw Error()
    const path=req.url
    if(req.method==='GET'){
      if(path==='/jobs')return send([...queue.list(),...shift?.list()??[]].map(row=>{
        const job=lookup(row.id)
        return {...row,title:job.state?.job?.description.slice(0,70),at:job.events[0]?.at}
      }).sort((a,b)=>String(b.at).localeCompare(String(a.at))))
      if(path.startsWith('/jobs/'))return send(assignment(path.slice(6)))
      if(path==='/'||path==='/portable.js'||/^\/assets\/[\w.-]+\.(js|css|woff2)$/.test(path)){
        const file=path==='/'?'dist/index.html':'dist'+path
        if(!existsSync(file))throw Error()
        res.setHeader('Content-Type',path==='/'?'text/html':path.endsWith('.css')?'text/css':path.endsWith('.woff2')?'font/woff2':'text/javascript')
        return res.end(readFileSync(file))
      }
    }
    if(req.method==='POST'){
      const input=await body(req)
      if(path==='/assignment')return send(assignment(input.id))
      if(path==='/cancel')return send({cancelled:queue.cancel(lookup(input.id).id)})
      if(path==='/jobs'||path==='/retry'){
        const id=path==='/jobs'?queue.enqueue(input):lookup(input.id).id
        if(path==='/retry')queue.retry(id,{renew:true})
        failures=0
        supervise()
        return send({id})
      }
      if(path==='/preview'){
        const job=lookup(input.id)
        if(!job.state?.build)throw Error()
        return send({output:await execute(job.state.build.code,input.value)})
      }
    }
    res.writeHead(404).end()
  }catch{res.writeHead(400).end('{"error":"Check input, URL or prototype execution."}')}
}).listen(4188,'127.0.0.1',()=>console.log('Studio listening on loopback',host))
