import {resolve4} from 'node:dns/promises'
import {get} from 'node:https'
import {isIP} from 'node:net'
import {Parser} from 'htmlparser2'

export function visibleText(html){
  const excluded=new Set(['script','style','iframe','noscript','template','svg'])
  let depth=0,text=''
  const parser=new Parser({
    onopentag(name){if(excluded.has(name))depth++},
    onclosetag(name){if(excluded.has(name))depth--},
    ontext(chunk){if(!depth&&text.length<18000)text+=' '+chunk}
  })
  parser.end(html)
  return text.replace(/\s+/g,' ').trim().slice(0,4500)
}

export function publicIP(ip) {
  if(isIP(ip)!==4) return false
  const [a,b]=ip.split('.').map(Number)
  return !(a===0||a===10||a===127||a>=224||a===169&&b===254||
    a===172&&b>=16&&b<=31||a===100&&b>=64&&b<=127||
    a===192&&[0,2,88,168].includes(b)||a===198&&[18,19,51].includes(b)||a===203&&b===0)
}
export function companyURL(value){
  const url=new URL(value)
  if(url.protocol!=='https:'||url.username||url.password||url.port||isIP(url.hostname)||!url.hostname.includes('.')||url.search)
    throw Error('Use a public HTTPS company page with no credentials, port or query')
  return url
}
export async function research(value){
  if(!value) return {status:'No URL supplied'}
  const url=companyURL(value)
  try {
    const [ip]=await resolve4(url.hostname)
    if(!publicIP(ip)) throw Error()
    const excerpt=await new Promise((resolve,reject)=>{
      const request=get(url,{family:4,lookup:(_host,_opts,cb)=>cb(null,ip,4),
        signal:AbortSignal.timeout(12000),headers:{Accept:'text/html'}},res=>{
        res.on('error',reject)
        if(res.statusCode!==200||!res.headers['content-type']?.startsWith('text/html')){
          res.destroy(); reject(Error()); return
        }
        let html=''
        res.setEncoding('utf8')
        res.on('data',s=>{html+=s;if(html.length>750000){res.destroy();reject(Error())}})
        res.on('end',()=>resolve(visibleText(html)))
      })
      request.on('error',reject)
    })
    if(!excerpt) throw Error()
    return {url:value,status:'Retrieved',excerpt,at:new Date().toISOString()}
  } catch { return {url:value,status:'Unavailable. Use job description only.'} }
}
