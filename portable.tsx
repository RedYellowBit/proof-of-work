import {createRoot} from 'react-dom/client'
import {Prototype} from './prototype'
const data=JSON.parse(document.getElementById('payload')!.textContent!)
createRoot(document.getElementById('root')!).render(<main><h1>{data.title}</h1><Prototype code={data.code} initial={data.initial}/></main>)
