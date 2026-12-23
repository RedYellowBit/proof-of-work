import {build} from 'vite'
import {readFileSync,writeFileSync} from 'node:fs'
const wasm=readFileSync(new URL(import.meta.resolve('@jitl/quickjs-wasmfile-release-sync/wasm'))).toString('base64')
const define={__WASM__:JSON.stringify(wasm)}
const libraries=['react','react-dom','scheduler','@phosphor-icons/react','@fontsource-variable/fraunces','@fontsource-variable/dm-sans','quickjs-emscripten-core','@jitl/quickjs-wasmfile-release-sync']
const notices=[...libraries,'fflate'].map(name=>name+'\n'+readFileSync('node_modules/'+name+'/LICENSE','utf8')).join('\n\n')
const banner='/*!\n'+notices.replaceAll('*/','* /')+'\n*/\n'
const demo=process.argv.includes('--demo')
const outDir=demo?'site':'dist'
await build({base:'./',define:{...define,__DEMO__:JSON.stringify(demo)},build:{outDir}})
const index=outDir+'/index.html'
writeFileSync(index,readFileSync(index,'utf8')+'\n<!--\n'+notices.replaceAll('-->','-- >')+'\n-->\n')
const result=await build({define:{...define,'process.env.NODE_ENV':'"production"','import.meta.url':'"about:blank"'},build:{write:false,lib:{entry:'portable.tsx',name:'Portable',formats:['iife']}}})
const js=result[0].output.find(x=>x.type==='chunk').code
writeFileSync(outDir+'/portable.js',banner+js)
