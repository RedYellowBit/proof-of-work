import {execFileSync} from 'node:child_process'
const git=process.platform==='win32'?'C:\\Program Files\\Git\\cmd\\git.exe':'/usr/bin/git'
const files=execFileSync(git,['ls-files','-z']).toString().split('\0').filter(Boolean)
for(const path of files){
  const bytes=execFileSync(git,['show',':'+path],{maxBuffer:16000000})
  if(bytes.includes(0))continue
  if([...bytes.toString().matchAll(/https?:\/\/([^\s/@]+)@/gi)].some(m=>m[1].includes(':'))){
    console.error('Credential-bearing URL blocked in',path)
    process.exitCode=1
  }
}
