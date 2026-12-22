import { getQuickJS } from 'quickjs-emscripten'
import { isDeepStrictEqual } from 'node:util'

export async function execute(code,input) {
  const engine = await getQuickJS()
  const vm = engine.newContext()
  const deadline = Date.now()+300
  vm.runtime.setMemoryLimit(12*1024*1024)
  vm.runtime.setMaxStackSize(256*1024)
  vm.runtime.setInterruptHandler(()=>Date.now()>deadline)
  try {
    const result = vm.evalCode('"use strict"; JSON.stringify(('+code+'\n)('+JSON.stringify(input)+'))')
    if(result.error) {
      result.error.dispose()
      throw Error('Syntax, runtime or resource limit failure')
    }
    const output = result.value.consume(handle=>vm.typeof(handle)==='string'?vm.getString(handle):'')
    if(!output || output.length>32768) throw Error('Invalid result size or type')
    return JSON.parse(output)
  } finally { vm.dispose() }
}

export async function review(code,cases) {
  const results=[]
  for(const item of cases) {
    try {
      const actual=await execute(code,item.input)
      results.push({...item,actual,passed:isDeepStrictEqual(actual,item.expected)})
    } catch(error) { results.push({...item,error:error.message,passed:false}) }
  }
  return {results,passed:results.length>=3 && results.every(r=>r.passed)}
}
