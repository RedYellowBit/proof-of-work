import { research } from './research.mjs'
import { profileItems } from './opportunity.mjs'

const TTL = 30 * 60 * 1000
const LIMIT = 32
const pendingByDatabase = new WeakMap()

export function resources(db, { fetchPage = research, profile = profileItems, now = Date.now } = {}) {
  db.exec('CREATE TABLE IF NOT EXISTS research_cache (url TEXT PRIMARY KEY, saved INTEGER, data TEXT)')
  const get = db.prepare('SELECT saved, data FROM research_cache WHERE url = ?')
  const remove = db.prepare('DELETE FROM research_cache WHERE url = ?')
  const put = db.prepare('INSERT OR REPLACE INTO research_cache (url, saved, data) VALUES (?, ?, ?)')
  const trim = db.prepare('DELETE FROM research_cache WHERE url IN (SELECT url FROM research_cache ORDER BY saved DESC, rowid DESC LIMIT -1 OFFSET ?)')
  let byFetcher = pendingByDatabase.get(db)
  if (!byFetcher) pendingByDatabase.set(db, byFetcher = new Map())
  let pending = byFetcher.get(fetchPage)
  if (!pending) byFetcher.set(fetchPage, pending = new Map())
  const profiles = new Map()

  return {
    async prepare(url, note) {
      if (!url) return { status: 'No URL supplied' }
      const row = get.get(url)
      if (row) {
        const age = now() - row.saved
        if (age >= 0 && age < TTL) {
          try {
            const result = JSON.parse(row.data)
            if (result && result.status === 'Retrieved') {
              note?.('cache', 'research hit')
              return result
            }
          } catch { /* Discard malformed cache entries. */ }
        }
        remove.run(url)
      }
      if (pending.has(url)) {
        note?.('cache', 'research shared')
        return pending.get(url)
      }
      note?.('cache', 'research miss')
      const work = Promise.resolve().then(() => fetchPage(url)).then(result => {
        if (result?.status === 'Retrieved') {
          put.run(url, now(), JSON.stringify(result))
          trim.run(LIMIT)
        }
        return result
      })
      pending.set(url, work)
      try { return await work } finally { pending.delete(url) }
    },
    profile(raw, note) {
      if (profiles.has(raw)) {
        note?.('cache','profile hit')
        const value = profiles.get(raw)
        profiles.delete(raw)
        profiles.set(raw, value)
        return [...value]
      }
      note?.('cache','profile miss')
      const value = profile(raw)
      profiles.set(raw, [...value])
      if (profiles.size > LIMIT) profiles.delete(profiles.keys().next().value)
      return [...value]
    }
  }
}
