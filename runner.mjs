import {newQuickJSWASMModuleFromVariant,newVariant} from 'quickjs-emscripten-core'
import variant from '@jitl/quickjs-wasmfile-release-sync'
let engine
export async function evaluate(code,input){
  engine??=newQuickJSWASMModuleFromVariant(newVariant(variant,{wasmBinary:Uint8Array.from(atob(__WASM__),c=>c.charCodeAt(0)).buffer}))
  const mod=await engine
  const vm=mod.newContext()
  vm.runtime.setMemoryLimit(12*1024*1024)
  vm.runtime.setMaxStackSize(256*1024)
  const end=Date.now()+350
  vm.runtime.setInterruptHandler(()=>Date.now()>end)
  try{
    const result=vm.evalCode('"use strict"; JSON.stringify(('+code+'\n)('+JSON.stringify(input)+'))')
    if(result.error){result.error.dispose();throw Error('Evaluation stopped')}
    const json=result.value.consume(h=>vm.typeof(h)==='string'?vm.getString(h):'')
    if(!json||json.length>32768)throw Error('Result outside limits')
    return JSON.parse(json)
  }finally{vm.dispose()}
}
