import { useRef, useState, type ReactNode } from 'react'

type Scalar = string | number | boolean
type Row = Record<string, Scalar>
type Props = { input: any; edit: (x: any) => void; output: any; actions:ReactNode; children?: ReactNode }

const scalar = (x: unknown): x is Scalar =>
  typeof x === 'string' || typeof x === 'boolean' || (typeof x === 'number' && Number.isFinite(x))
const object = (x: unknown): x is Record<string, unknown> =>
  x !== null && typeof x === 'object' && !Array.isArray(x)

function tableKey(input: unknown): string | undefined {
  if (!object(input)) return undefined
  const arrays = Object.keys(input).filter(key => Array.isArray(input[key]))
  if (arrays.length !== 1) return undefined
  const key = arrays[0], rows = input[key] as unknown[]
  if (!rows.length || rows.length > 100 || !object(rows[0])) return undefined
  const keys = Object.keys(rows[0])
  if (!keys.length || !keys.every(k => scalar((rows[0] as Record<string, unknown>)[k]))) return undefined
  if (!rows.every(row => object(row) && Object.keys(row).length === keys.length &&
    keys.every(k => Object.hasOwn(row, k) && scalar(row[k]) && typeof row[k] === typeof (rows[0] as Record<string, unknown>)[k]))) return undefined
  return Object.keys(input).every(k => k === key || scalar(input[k])) ? key : undefined
}

export function supportsTable(input: any): boolean { return tableKey(input) !== undefined }

function parse(value: string, example: Scalar): Scalar | undefined {
  if (typeof example === 'string') return value
  if (typeof example === 'boolean') return value === 'true' ? true : value === 'false' ? false : undefined
  if (!value.trim()) return undefined
  const number = Number(value)
  return Number.isFinite(number) ? number : undefined
}

function csvCell(value: unknown): string {
  let text = String(value ?? '')
  if (/^[\s\u0000-\u0008\u000e-\u001f]*[=+\-@]/.test(text)) text = "'" + text
  return '"' + text.replace(/"/g, '""') + '"'
}

function outputTable(value: unknown): { keys: string[]; rows: Row[] } | undefined {
  if (!Array.isArray(value) || !value.length || !object(value[0])) return undefined
  const keys = Object.keys(value[0])
  if (!keys.length || !value.every(row => object(row) && Object.keys(row).length === keys.length && keys.every(key => Object.hasOwn(row, key) && scalar(row[key])))) return undefined
  return { keys, rows: value as Row[] }
}

export function DataLab({ input, edit, output, actions, children }: Props) {
  const detected = tableKey(input)
  const schema = useRef<{ key: string; row: Row } | null>(null)
  if (detected) schema.current = { key: detected, row: { ...input[detected][0] } }
  const saved = schema.current
  const key = detected ?? (saved && object(input) && Array.isArray(input[saved.key]) && (input[saved.key] as unknown[]).length === 0 &&
    Object.keys(input).every(k => k === saved.key || scalar(input[k])) ? saved.key : undefined)
  const template = key && saved?.key === key ? saved.row : undefined
  const rows: Row[] = key ? input[key] : []
  const keys = template ? Object.keys(template) : []
  const [message, setMessage] = useState('')
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState<{ key: string; ascending: boolean } | null>(null)
  const changeRows = (next: Row[]) => { if (key) edit({ ...input, [key]: next }) }

  function paste(text: string) {
    if(text.length>60000){setMessage('Use a smaller selection.');return}
    const lines = text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n')
    const header = lines.shift()?.split('\t') ?? []
    if (header.length !== keys.length || !keys.every((k, i) => header[i] === k)) {
      setMessage('Paste rejected. headers must exactly match the table columns.'); return
    }
    if (!lines.length || lines.length > 100) { setMessage('Paste rejected. provide 1 to 100 rows.'); return }
    const next: Row[] = []
    for (const line of lines) {
      const cells = line.split('\t')
      if (cells.length !== keys.length) { setMessage('Paste rejected. incorrect column count.'); return }
      const row: Row = Object.create(null)
      for (let i = 0; i < keys.length; i++) {
        const value = parse(cells[i], template![keys[i]])
        if (value === undefined) { setMessage('Paste rejected. invalid cell value.'); return }
        row[keys[i]] = value
      }
      next.push(row)
    }
    setFilter("");changeRows(next); setMessage('Table replaced from pasted data.')
  }

  const summary = object(output) ? Object.entries(output).filter(([, value]) => typeof value === 'number' && Number.isFinite(value)) : []
  const directTable = outputTable(output)
  const arrayEntries = object(output) ? Object.entries(output).filter(([, value]) => Array.isArray(value)) : []
  const nestedTable = arrayEntries.length === 1 ? outputTable(arrayEntries[0][1]) : undefined
  const result = directTable ?? nestedTable
  const handled = directTable || (object(output) && Object.entries(output).every(([name, value]) =>
    (typeof value === 'number' && Number.isFinite(value)) || (nestedTable && name === arrayEntries[0][0])))
  const shown = result ? result.rows.filter(row => result.keys.some(k => String(row[k]).toLowerCase().includes(filter.toLowerCase()))) : []
  if (sort && result?.keys.includes(sort.key)) shown.sort((a, b) => {
    const x = a[sort.key], y = b[sort.key]
    const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })
    return sort.ascending ? order : -order
  })
  function download() {
    if (!result) return
    const csv = [result.keys, ...shown.map(row => result.keys.map(k => row[k]))].map(row => row.map(csvCell).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = 'results.csv'; link.click()
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  return <section className="data-lab">
    {key && template ? <>
      <div className="data-lab-controls">{Object.entries(input as Record<string, unknown>).filter(([k]) => k !== key).map(([k, value]) =>
        <label key={k}>{k}{typeof value === 'boolean'
          ? <input type="checkbox" checked={value} onChange={e => edit({ ...input, [k]: e.target.checked })} />
          : <input type={typeof value === 'number' ? 'number' : 'text'} value={String(value)} onChange={e => {
            const next = parse(e.target.value, value as Scalar); if (next !== undefined) edit({ ...input, [k]: next })
          }} />}</label>)}</div>
      <div className="data-lab-scroll"><table><caption>Input data</caption><thead><tr>{keys.map(k => <th scope="col" key={k}>{k}</th>)}<th scope="col">Remove</th></tr></thead><tbody>
        {rows.map((row, i) => <tr key={i}>{keys.map(k => <td key={k}>{typeof template[k] === 'boolean'
          ? <input aria-label={`${k}, row ${i + 1}`} type="checkbox" checked={row[k] as boolean} onChange={e => changeRows(rows.map((r, j) => j === i ? { ...r, [k]: e.target.checked } : r))} />
          : <input aria-label={`${k}, row ${i + 1}`} type={typeof template[k] === 'number' ? 'number' : 'text'} value={String(row[k])} onChange={e => {
            const value = parse(e.target.value, template[k]); if (value !== undefined) changeRows(rows.map((r, j) => j === i ? { ...r, [k]: value } : r))
          }} />}</td>)}<td><button type="button" aria-label={`Remove row ${i + 1}`} onClick={() => changeRows(rows.filter((_, j) => j !== i))}>−</button></td></tr>)}
      </tbody></table></div>
      <button type="button" disabled={rows.length >= 100} onClick={() => changeRows([...rows, { ...template }])}>+ Add row</button>
      <label className="data-lab-paste">Paste tab-separated data with headers<textarea placeholder={keys.join('\t')} onPaste={e => { e.preventDefault(); paste(e.clipboardData.getData('text/plain')) }} /></label>
      <p role="status">{message}</p>
    </> : <p>Input is not a supported table.</p>}
    {actions}
    {output !== undefined && <section aria-label="Results">
      {summary.length > 0 && <dl className="data-lab-summary">{summary.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{String(value)}</dd></div>)}</dl>}
      {result && <><div className="data-lab-controls"><label>Filter results<input type="search" value={filter} onChange={e => setFilter(e.target.value)} /></label><button type="button" onClick={download}>Download CSV</button></div>
        <div className="data-lab-scroll"><table><caption>Results ({shown.length} rows)</caption><thead><tr>{result.keys.map(k => <th key={k} scope="col" aria-sort={sort?.key === k ? (sort.ascending ? 'ascending' : 'descending') : 'none'}><button type="button" onClick={() => setSort({ key: k, ascending: sort?.key === k ? !sort.ascending : true })}>{k}</button></th>)}</tr></thead><tbody>{shown.map((row, i) => <tr key={i}>{result.keys.map(k => <td key={k}>{String(row[k])}</td>)}</tr>)}</tbody></table></div></>}
      {!handled && children}
    </section>}
  </section>
}
