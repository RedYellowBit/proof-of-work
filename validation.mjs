// Tirion's half-trend candidate, restricted to historical validation.
// Keep the ongoing field evaluation on its previously frozen rule.
import {readFileSync} from 'node:fs'
import {compare,metrics} from './comparison.mjs'

export function dampedFlag([bikes,docks,prior]) {
  const change = (bikes - prior) / 2
  const empty = 2*bikes <= prior+1 && (bikes === 0 || bikes+change <= 1)
  const full = docks+prior <= bikes+1 && (docks === 0 || docks-change <= 1)
  return Number(empty) + 2*Number(full)
}

export function validateHistory(){
  const rows = JSON.parse(readFileSync(new URL('./docs/station-counts.json',import.meta.url),'utf8'))
  const {baseline,candidate} = compare(rows)
  const counts = {tp:0,fp:0,fn:0,tn:0}
  for(const row of rows){
    const flag = dampedFlag(row)
    const [,,,observed,n] = row
    for(const bit of [1,2]){
      const predicted = Number(Boolean(flag & bit))
      const actual = Number(Boolean(observed & bit))
      const key = ['tn','fp','fn','tp'][2*actual+predicted]
      counts[key] += n
    }
  }
  return {baseline,frozen:candidate,damped:metrics(counts)}
}

if(import.meta.main) console.table(validateHistory())
