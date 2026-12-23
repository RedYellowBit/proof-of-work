import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { resources } from '../cache.mjs'

test('research caches successes, expires entries, and skips missing URLs', async () => {
  const db = new DatabaseSync(':memory:')
  let time = 0, calls = 0
  const events = []
  const cache = resources(db, { now: () => time, fetchPage: async url => ({ url, status: 'Retrieved', excerpt: String(++calls), at: 'now' }) })
  const note = (...event) => events.push(event)
  assert.deepEqual(await cache.prepare('', note), { status: 'No URL supplied' })
  assert.equal((await cache.prepare('https://example.com', note)).excerpt, '1')
  assert.equal((await cache.prepare('https://example.com', note)).excerpt, '1')
  time = 30 * 60 * 1000
  assert.equal((await cache.prepare('https://example.com', note)).excerpt, '2')
  assert.deepEqual(events, [['cache', 'research miss'], ['cache', 'research hit'], ['cache', 'research miss']])
  db.close()
})

test('shares in-flight work and cleans up failures', async () => {
  const db = new DatabaseSync(':memory:')
  let calls = 0, release
  const fetchPage = () => { calls++; return new Promise(resolve => { release = resolve }) }
  const first = resources(db, { fetchPage })
  const second = resources(db, { fetchPage })
  const events = []
  const a = first.prepare('url', (...e) => events.push(e))
  const b = second.prepare('url', (...e) => events.push(e))
  await Promise.resolve()
  release({ status: 'Unavailable' })
  await Promise.all([a, b])
  assert.equal(calls, 1)
  assert.deepEqual(events, [['cache', 'research miss'], ['cache', 'research shared']])
  const c = first.prepare('url')
  await Promise.resolve()
  release({ status: 'Unavailable' })
  await c
  assert.equal(calls, 2)
  let attempts = 0
  const broken = resources(db, { fetchPage: async () => { attempts++; throw Error('failed') } })
  await assert.rejects(broken.prepare('other'))
  await assert.rejects(broken.prepare('other'))
  assert.equal(attempts, 2)
  db.close()
})

test('limits research and profile caches to 32 entries', async () => {
  const db = new DatabaseSync(':memory:')
  let time = 0, profileCalls = 0
  const cache = resources(db, { now: () => time++, fetchPage: async url => ({ url, status: 'Retrieved' }), profile: raw => { profileCalls++; return [raw] } })
  for (let i = 0; i < 33; i++) {
    await cache.prepare(String(i))
    cache.profile(String(i))
  }
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM research_cache').get().count, 32)
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM research_cache WHERE url = ?').get('0').count, 0)
  cache.profile('1').push('mutation')
  assert.deepEqual(cache.profile('1'), ['1'])
  assert.equal(profileCalls, 33)
  cache.profile('0')
  assert.equal(profileCalls, 34)
  db.close()
})
