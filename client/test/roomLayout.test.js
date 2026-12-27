import { test } from 'node:test'
import assert from 'node:assert'
import { activePanel, bottomOpenForType, panelsFor, parseSizes, parseView, tabForType } from '../src/utils/roomLayout.js'

const SIDE = [{ id: 'guide', roles: ['interviewer'] }, { id: 'notes' }]
const CENTER = [{ id: 'code' }, { id: 'whiteboard', opensFor: ['system-design'] }]

test('unreadable or hostile saved layouts fall back to everything open', () => {
  for (const raw of [null, '', '{', 'null', '7', '[]', '{"sideOpen":"no","bottomOpen":1,"sideTab":{}}']) {
    const view = parseView(raw)
    assert.strictEqual(view.sideOpen, true, String(raw))
    assert.strictEqual(view.bottomOpen, null, String(raw))
    assert.strictEqual(view.sideTab, null, String(raw))
  }
})

test('a saved layout survives a round trip', () => {
  const view = { sideOpen: false, bottomOpen: false, sideTab: 'notes', editorTab: 'whiteboard', bottomTab: 'output', phoneView: 'code' }
  assert.deepStrictEqual(parseView(JSON.stringify(view)), view)
  const sizes = { side: 333, bottom: 222, question: 61 }
  assert.deepStrictEqual(parseSizes(JSON.stringify(sizes)), sizes)
})

test('sizes stay within usable limits', () => {
  assert.deepStrictEqual(parseSizes('{"side":3,"bottom":99999,"question":"50"}'), { side: 240, bottom: 900, question: 48 })
  assert.strictEqual(parseSizes(null, 1280).side, 346)
  assert.strictEqual(parseSizes(null, 3000).side, 400)
})

test('the guide is only ever a panel for the interviewer', () => {
  assert.deepStrictEqual(panelsFor(SIDE, 'interviewer').map((p) => p.id), ['guide', 'notes'])
  for (const role of ['interviewee', 'viewer', undefined]) {
    const panels = panelsFor(SIDE, role)
    assert.deepStrictEqual(panels.map((p) => p.id), ['notes'])
    assert.strictEqual(activePanel(panels, 'guide'), 'notes')
  }
})

test('system design starts on the whiteboard with the bottom panel folded', () => {
  assert.strictEqual(tabForType(CENTER, 'system-design'), 'whiteboard')
  assert.strictEqual(tabForType(CENTER, 'leetcode'), 'code')
  assert.strictEqual(bottomOpenForType('system-design'), false)
  assert.strictEqual(bottomOpenForType('general'), true)
})
