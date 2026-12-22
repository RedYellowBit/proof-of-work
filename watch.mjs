import {spawnSync} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
for(let attempt=1;attempt<=4;attempt++){
  const run=spawnSync(process.execPath,['night.mjs',process.argv[2]],{windowsHide:true,stdio:'inherit'})
  if(run.status===0)break
  console.error(new Date().toISOString(),'Observation process stopped',run.status)
  if(attempt===4)process.exitCode=1
  else await sleep(10000)
}
