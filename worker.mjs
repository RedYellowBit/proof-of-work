import {readFileSync} from 'node:fs'
import {open} from './store.mjs'
const store=open()
try{
  const [, ,path,id]=process.argv
  if(path==='--retry')store.retry(id,{renew:true})
  else if(path){
    const input=JSON.parse(readFileSync(path,'utf8').replace(/^\uFEFF/,''))
    for(const item of [input].flat())store.enqueue(item)
  }
  await store.drain()
}finally{store.close()}
