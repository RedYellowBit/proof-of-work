import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execute} from '../review.mjs'
import {dampedFlag} from '../validation.mjs'

const rows=JSON.parse(readFileSync(new URL('../docs/station-counts.json',import.meta.url),'utf8'))

// Tirion candidates run only inside QuickJS, only on historical validation rows.
const rules=[
  "rows=>rows.map(([b,d,p])=>{const c=(b-p)/2;return Number(2*b<=p+1&&(b<3||b+c<=1))+2*Number(d+p<=b+1&&(d<3||d-c<=1))})",
  "rows=>rows.map(([b,d,p])=>{const c=(b-p)/2;return Number(2*b<=p+1&&(b<3||2*b!==p+1||b+c<=1))+2*Number(d+p<=b+1&&(d<3||d+p!==b+1||d-c<=1))})"
]

function reference([bikes,docks,prior],boundaryOnly){
  const projected=[2*bikes-prior,docks+prior-bikes]
  const stock=[bikes,docks]
  return projected.reduce((mask,forecast,side)=>{
    const keep=stock[side]<3 || (boundaryOnly && forecast!==1) || stock[side]+forecast<=2
    return forecast<=1 && keep ? mask | (1<<side) : mask
  },0)
}

test('two units account for most extra half-trend misses',()=>{
  let missedAtTwo=0
  for(const row of rows){
    const [b,d,p,observed,n]=row
    const original=Number(2*b<=p+1)+2*Number(d+p<=b+1)
    if((original & observed) && !(dampedFlag(row) & observed) && row[observed-1]===2)missedAtTwo+=n
  }
  assert.equal(missedAtTwo,213)
})

for(const [index,code] of rules.entries()){
  test('historical damping from three units, '+(index?'boundary only':'all projections'),async()=>{
    let falseAlerts=0,missed=0
    for(let i=0;i<rows.length;i+=900){
      const batch=rows.slice(i,i+900)
      const flags=await execute(code,batch.map(r=>r.slice(0,3)))
      assert.deepEqual(flags,batch.map(r=>reference(r,index===1)))
      batch.forEach((row,j)=>{
        const [,,,observed,n]=row
        for(const bit of [1,2]){
          if((flags[j] & bit) && observed!==bit)falseAlerts+=n
          if(!(flags[j] & bit) && observed===bit)missed+=n
        }
      })
    }
    assert.deepEqual([falseAlerts,missed],index?[35973,3178]:[35412,3185])
  })
}
