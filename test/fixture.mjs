import {open} from '../store.mjs'
export const job={description:'Normalize product prices',profile:'JS'}
export async function fixture(role,prompt){
  if(role==='scout')return {brief:'prices'}
  if(role==='architect')return {problem:'Tax',contract:'Double',cases:[0,2,-1].map(input=>({input,expected:input*2}))}
  if(role==='builder')return {code:prompt.includes('Wrong')?'x=>2*x':'x=>x'}
  if(role==='reviewer')return {approved:true,findings:prompt.includes('2*x')?'OK':'Wrong'}
  return {pitch:'Prototype',limitations:'Numbers only'}
}
if(process.argv[2]==='interrupt'){
  const store=open(process.argv[3])
  store.enqueue(job)
  await store.drain((role,prompt)=>{
    if(role==='builder')process.kill(process.pid,'SIGKILL')
    return fixture(role,prompt)
  })
}
