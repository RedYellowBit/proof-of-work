import {spawn} from 'node:child_process'
import {join} from 'node:path'
import {mkdirSync} from 'node:fs'
export const binary=process.env.TIRION_BIN || (process.platform==='win32'?
  join(process.env.LOCALAPPDATA,'Programs','tirion','tirion.exe'):'tirion')

export function tirion(prompt,dir,signal){
  mkdirSync(dir,{recursive:true})
  return new Promise((resolve,reject)=>{
    const child=spawn(binary,['--prompt','-','--build-provider-profile','chatgpt',
      '--prompt-permission-mode','fail-on-ask','--deny-tool','*','--no-subagents',
      '--shell-sandbox','required','--no-memory-auto-save','--max-model-requests','2'],
      {cwd:dir,windowsHide:true,timeout:480000,signal,stdio:['pipe','pipe','pipe']})
    let reason='failed'
    child.stderr.on('data',chunk=>{
      const message=chunk.toString()
      if(/429|quota|usage limit|rate.limit/i.test(message))reason='quota'
      else if(reason==='failed'&&/timed out|timeout|ECONN|ENOTFOUND|unavailable|50[234]/i.test(message))reason='transient'
    })
    let output=''
    child.stdout.setEncoding('utf8')
    child.stdout.on('data',s=>{output+=s;if(output.length>120000)child.kill()})
    child.on('error',()=>reject(Error('Tirion unavailable')))
    child.stdin.on('error',()=>{})
    child.on('close',status=>{
      if(status!==0) return reject(Error('Tirion '+(status===null?'transient':reason)))
      try { resolve(JSON.parse(output.trim().replace(/^\x60{3}(?:json)?|\x60{3}$/gi,'').trim())) }
      catch { reject(Error('Tirion did not return JSON')) }
    })
    child.stdin.end(prompt)
  })
}
