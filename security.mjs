import {execFileSync} from 'node:child_process'
const files=execFileSync('git',['ls-files','-z']).toString().split('\0').filter(Boolean)
for(const path of files){
  const bytes=execFileSync('git',['show',':'+path],{maxBuffer:16000000})
  if(bytes.includes(0))continue
  if(/https?:\/\/[^\s/@]+:[^\s/@]+@/i.test(bytes.toString())){
    console.error('Credential-bearing URL blocked in',path)
    process.exitCode=1
  }
}
