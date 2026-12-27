import { test } from 'node:test'
import assert from 'node:assert'
import { ROUND_LIST } from '../src/data/rounds/list.js'
import { activePanel, bottomOpenForRound, panelsFor, parseSizes, parseView, tabForRound } from '../src/utils/roomLayout.js'

const SIDE = [{ id: 'guide', roles: ['interviewer'] }, { id: 'notes' }]
const CENTER = [{ id: 'code' }, { id: 'whiteboard' }, { id: 'probes', opensFor: 'stories' }]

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

test('each round opens on its own tab, and only code rounds start with the output open', () => {
  const opens = Object.fromEntries(ROUND_LIST.map((round) => [round.id, [tabForRound(CENTER, round), bottomOpenForRound(round)]]))
  assert.deepStrictEqual(opens['system-design'], ['whiteboard', false])
  assert.deepStrictEqual(opens['low-level-design'], ['code', true])
  assert.deepStrictEqual(opens.behavioral, ['probes', false])
  assert.deepStrictEqual(opens.algorithms, ['code', true])
  // Someone without the round's tab, such as a viewer, still gets one.
  assert.strictEqual(tabForRound([{ id: 'code' }], { firstTab: 'stories' }), 'code')
})

test('a panel can depend on the room, and a quiet one never opens by itself', () => {
  const panels = [{ id: 'feedback', quiet: true, when: ({ feedback }) => feedback.length > 0 }, { id: 'notes' }]
  assert.deepStrictEqual(panelsFor(panels, 'interviewee', { feedback: [] }).map((p) => p.id), ['notes'])
  const shown = panelsFor(panels, 'interviewee', { feedback: [1] })
  assert.strictEqual(shown.length, 2)
  assert.strictEqual(activePanel(shown, null), 'notes')
  assert.strictEqual(activePanel(shown, 'feedback'), 'feedback')
})
