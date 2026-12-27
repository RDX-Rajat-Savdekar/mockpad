import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { fakeStorage } from './helpers.js'
import { deleteStory, emptyStory, exportStories, importStories, loadStories, MAX_FIELD, saveStory } from '../src/utils/stories.js'

const story = (fields) => ({ ...emptyStory(), title: 'Billing outage', actions: 'I paused the job', tags: ['ownership'], ...fields })
const file = (stories, extra) => JSON.stringify({ app: 'mockpad', kind: 'stories', version: 1, stories, ...extra })

let items
beforeEach(() => { items = fakeStorage() })

test('saves, edits and deletes', () => {
  const first = story()
  assert.equal(saveStory(first), null)
  saveStory(story({ title: 'Second' }))
  saveStory({ ...first, title: 'Billing outage, again' })
  assert.deepEqual(loadStories().stories.map((s) => s.title), ['Second', 'Billing outage, again'])
  deleteStory(first.id)
  assert.equal(loadStories().stories.length, 1)
})

test('an export can be imported elsewhere, and importing twice adds nothing', () => {
  saveStory(story())
  const text = exportStories(loadStories().stories)
  fakeStorage()
  assert.deepEqual(importStories(text), { added: 1, already: 0, skipped: 0 })
  assert.deepEqual(importStories(text), { added: 0, already: 1, skipped: 0 })
})

test('an edited copy is added beside the original', () => {
  const mine = story()
  saveStory(mine)
  assert.equal(importStories(file([{ ...mine, result: 'Fixed in an hour' }])).added, 1)
  const { stories } = loadStories()
  assert.equal(stories.length, 2)
  assert.notEqual(stories[0].id, stories[1].id)
  assert.ok(stories.some((s) => s.result === ''))
})

test('damaged or foreign files change nothing', () => {
  saveStory(story())
  const before = items.get('mockpad-stories')
  for (const text of ['', '{', 'null', '[]', '"x"', '{"stories":[]}', file('x'), file([], { version: 2 }), file([], { kind: 'sessions' }), exportStories([]).slice(0, 30), 'x'.repeat(2_000_001)]) {
    assert.ok(importStories(text).error, text.slice(0, 40))
  }
  assert.equal(items.get('mockpad-stories'), before)
})

test('hostile stories are cut down to known fields', () => {
  const text = `{"app":"mockpad","kind":"stories","version":1,"stories":[
    {"id":"<img src=x onerror=alert(1)>","title":{"a":1},"situation":"<script>alert(1)</script>","tags":["conflict","evil","conflict"],"__proto__":{"admin":true},"extra":"x","updatedAt":"now"},
    {"id":["a"],"title":"${'t'.repeat(500)}","actions":"${'a'.repeat(9000)}","tags":"ownership"},
    null, 5, "text", [], {}, {"title":"   "}]}`
  assert.deepEqual(importStories(text), { added: 2, already: 0, skipped: 6 })
  const [first, second] = loadStories().stories
  assert.match(first.id, /^[\w-]{36}$/)
  assert.equal(first.title, 'Untitled story')
  assert.equal(first.situation, '<script>alert(1)</script>') // kept as text; React never treats it as markup
  assert.deepEqual(first.tags, ['conflict'])
  assert.equal(first.extra, undefined)
  assert.equal(first.admin, undefined)
  assert.equal({}.admin, undefined)
  assert.equal(second.title.length, 120)
  assert.equal(second.actions.length, MAX_FIELD)
  assert.deepEqual(second.tags, [])
})

test('a huge list stops at the limit', () => {
  const many = Array.from({ length: 500 }, (_, i) => story({ title: `Story ${i}` }))
  assert.deepEqual(importStories(file(many)), { added: 200, already: 0, skipped: 300 })
})

test('damaged storage is reported and kept aside on the next save', () => {
  items.set('mockpad-stories', '[{"title":')
  assert.equal(loadStories().damaged, true)
  assert.equal(saveStory(story()), null)
  assert.equal(items.get('mockpad-stories-damaged'), '[{"title":')
  assert.equal(loadStories().stories.length, 1)
})

test('full and blocked storage are reported, not thrown', () => {
  fakeStorage({ limit: 50 })
  assert.equal(saveStory(story()), 'full')
  assert.deepEqual(importStories(file([story()])), { problem: 'full' })
  fakeStorage({ blocked: true })
  assert.equal(saveStory(story()), 'blocked')
  assert.deepEqual(loadStories(), { stories: [], damaged: false })
})
