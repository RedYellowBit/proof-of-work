import {test} from 'node:test'
import {fixture,job} from './fixture.mjs'
import {run} from '../crew.mjs'
import assert from 'node:assert/strict'

test('Omega keeps duplicate holdouts out of the initial build and unrelated repairs',async()=>{
 const hidden={input:{b:9,a:5},expected:14}
 const cases=[hidden,{input:{a:0,b:3},expected:3},{input:{a:2,b:2},expected:4},
   {input:{a:5,b:9},expected:14}]
 const prompts=[]
 const store={once:(_n,_role,work)=>work()}
 const result=await run(job,store,async(role,prompt)=>{
   if(role==='architect')return {problem:'Combine two charges',contract:'Add a and b',cases}
   if(role==='builder'){
     prompts.push(prompt)
     return {code:prompts.length===1?'x=>x.a===0?0:x.a+x.b':'x=>x.a+x.b'}
   }
   if(role==='reviewer')return {approved:true,findings:'Check zero charges'}
   return fixture(role,prompt)
 })
 assert.equal(prompts.length,2)
 for(const prompt of prompts)assert.doesNotMatch(prompt,/"expected":14/)
 assert.match(prompts[1],/"actual":0/)
 assert.equal(result.tests.results.length,4)
 assert.equal(result.review.approved,true)
})
