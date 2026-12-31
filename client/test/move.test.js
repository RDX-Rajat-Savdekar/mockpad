import assert from 'node:assert/strict'
import test from 'node:test'
import { fakeStorage } from './helpers.js'

globalThis.location = { host: 'mockpad.rajatsavdekar.dev' }
const { moveIn, NEW_ORIGIN, OLD_ORIGIN, pack, unpack, whereTo } = await import('../src/utils/move.js')
const { pageOf, sourceOf } = await import('../src/utils/visits.js')
const answers = async () => ({ ok: true, json: async () => ({ app: 'mockpad' }) })
const FROM = `${OLD_ORIGIN}/`

test('an old room link leads to the same room, with what was saved', async () => {
  const old = fakeStorage()
  const at = { pathname: '/room/abc', search: '?type=leetcode', hash: '#x' }
  assert.equal(await whereTo(at, answers), `${NEW_ORIGIN}/room/abc?type=leetcode#x`)
  assert.equal(await whereTo({ ...at, hash: '#moved=planted' }, answers), `${NEW_ORIGIN}/room/abc?type=leetcode`)
  old.set('mockpad-session-1', '{"title":"Été 👋"}')
  old.set('mockpad-stories', '[{"id":"a"},{"id":"b"}]')
  old.set('someone-else', 'x')
  const next = new URL(await whereTo(at, answers))
  assert.equal(next.pathname + next.search, '/room/abc?type=leetcode')

  const here = fakeStorage()
  here.set('mockpad-stories', '[{"id":"b","title":"newer"},{"id":"c"}]')
  await moveIn(next.hash, FROM)
  assert.equal(here.get('mockpad-session-1'), '{"title":"Été 👋"}')
  assert.deepEqual(JSON.parse(here.get('mockpad-stories')).map((s) => s.title ?? s.id), ['newer', 'c', 'a'])
  assert.equal(here.has('someone-else'), false)
  here.delete('mockpad-session-1') // deleted here, so the next old link must not bring it back
  await moveIn(next.hash, FROM)
  assert.equal(here.has('mockpad-session-1'), false)
})

test('people stay on the old address while the new one is not ready, or too much is saved', async () => {
  const old = fakeStorage()
  const at = { pathname: '/', search: '', hash: '' }
  const asleep = [async () => { throw new TypeError('no such address') }, async () => ({ ok: false }), async () => ({ ok: true, json: async () => ({}) })]
  for (const probe of asleep) assert.equal(await whereTo(at, probe), null)
  old.set('mockpad-interview-report-1', Array.from({ length: 200_000 }, () => Math.random().toString(36)).join(''))
  assert.equal(await whereTo(at, answers), null)
})

test('nobody else can put things into the browser through a link', async () => {
  const link = `#moved=${await pack([['mockpad-stories', '[]'], ['other', 'x']])}`
  for (const from of ['', 'https://evil.example/', `${OLD_ORIGIN}.evil.example/`]) {
    const here = fakeStorage()
    await moveIn(link, from)
    assert.equal(here.size, 0)
  }
  const here = fakeStorage()
  await moveIn('#moved=damaged', FROM)
  await moveIn(link, FROM)
  assert.deepEqual([...here.keys()], ['mockpad-stories', 'mockpad-moved-in'])
  assert.deepEqual(await unpack(link.slice(7)), [['mockpad-stories', '[]'], ['other', 'x']])
})

test('visits name a page and a kind of site, never an address', () => {
  assert.equal(pageOf('/'), 'home')
  assert.equal(pageOf('/room/secret-id'), 'room')
  assert.equal(pageOf('/admin'), undefined)
  assert.equal(sourceOf(''), 'direct')
  assert.equal(sourceOf(`${OLD_ORIGIN}/room/x`), 'direct')
  assert.equal(sourceOf('https://www.google.co.in/search?q=x'), 'google')
  assert.equal(sourceOf('https://notgithub.com/'), 'other')
})
