import {open} from './store.mjs'
import {writeFileSync,mkdirSync} from 'node:fs'
import {review} from './review.mjs'
import assert from 'node:assert/strict'
const db=open()
const {id,state,status,events}=db.snapshot('a23c829b923085f1bb4d7d9f30fe0980152767205173ac4eac5552220b0b6046')
db.close()
assert.equal(status,'verified')
const invalid={error:'INVALID_INPUT'}
const row={actual:1,score:0}
const input={threshold:0,rows:[row]}
const extra=[
  {input,expected:{tp:1,tn:0,fp:0,fn:0,precision:1,recall:1,f1:1}},
  {input:{...input,extra:true},expected:invalid},
  {input:{...input,rows:[{...row,score:'0'}]},expected:invalid},
  {input:{...input,rows:[{...row,actual:true}]},expected:invalid},
  {input:{threshold:1,rows:[{actual:0,score:1},row]},expected:{tp:0,tn:0,fp:1,fn:1,precision:0,recall:0,f1:0}},
  {input:{threshold:0.6,rows:[{actual:1,score:0.6},row,{actual:0,score:0.3}]},expected:{tp:1,tn:1,fp:0,fn:1,precision:1,recall:0.5,f1:0.6667}}
]
const tests=await review(state.build.code,[...state.plan.cases,...extra])
assert.ok(tests.passed)
const verifiedAt=new Date().toISOString()
const data={id,status,events,verifiedAt,state:{
  source:{url:state.source.url,status:state.source.status,at:state.source.at},
  scout:{brief:'The internship focuses on model experiments and structured financial data. Domyn describes traceability as a priority in financial workflows.'},
  plan:{problem:'Overall accuracy can hide missed risk flags. Which threshold catches more flags without flooding a reviewer with false positives?',contract:'Scores at or above the threshold count as positive. Compare precision, recall and F1 on synthetic predictions.'},
  build:{code:state.build.code},tests,review:{approved:true,findings:'The reviewer approved six synthetic checks. A separate QuickJS replay included six additional edge cases.'},
  report:{pitch:'I built a small evaluation tool for Domyn’s AI Engineering and Research internship. Move the threshold to see which risk flags a classifier misses and how precision changes. I would use this experiment to discuss the cost of false negatives before comparing models on representative data.',limitations:'Synthetic predictions only. This evaluates outputs, not a trained model. No Domyn data, affiliation or deployment. The posting may have closed.'}
}}
mkdirSync('examples',{recursive:true})
writeFileSync('examples/domyn.json',JSON.stringify(data,null,2)+'\n')
console.log('Independently verified',tests.results.length,verifiedAt)
