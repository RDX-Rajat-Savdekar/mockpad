const assert = require('assert/strict')
const test = require('node:test')
const { cardSoFar, checkCard, checkComments, checkDrawing, describeDrawing } = require('../../interview/board')

const AB = [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }]

test('only shapes the page can draw get through', () => {
  for (const bad of [null, {}, { kind: 'none' }, { kind: 'constructor' }, { kind: 'code', code: '' }, { kind: 'steps', frames: [{}] }, { kind: 'list', items: 'x' }, { kind: 'diagram', layout: 'flow', nodes: [{ id: 'a', label: 'A' }] }, { kind: 'diagram', layout: 'pie', nodes: AB }, { kind: 'diagram', layout: 'sequence', nodes: AB, edges: [] }]) {
    assert.equal(checkCard(bad), null)
  }
})

test('edges to missing boxes and wrong line numbers are dropped', () => {
  const card = checkCard({ kind: 'diagram', layout: 'flow', title: 't', nodes: [...AB, AB[0]], edges: [{ from: 'a', to: 'b' }, { from: 'a', to: 'c' }] })
  assert.deepEqual(card.edges, [{ from: 'a', to: 'b', label: '' }])
  assert.deepEqual(checkCard({ kind: 'code', title: 't', code: 'x = 1', marks: [1, -2, 'a', 1.5, 99] }).marks, [1])
})

test('a comment must point at something that is there', () => {
  const work = { code: 'x = sorted(y)', notes: 'k can be 0', drawing: { boxes: [{ id: 'A', label: 'Cache' }], arrows: [] } }
  const kept = (c) => checkComments([{ text: 'Why?', ...c }], work).length
  assert.deepEqual([{ on: 'code', quote: 'sorted(y)' }, { on: 'code', quote: 'heapq' }, { on: 'notes', quote: 'k can be 0' }, { on: 'drawing', box: 'A' }, { on: 'drawing', box: 'B' }, { on: 'toString', quote: 'xx' }].map(kept), [1, 0, 1, 1, 0, 0])
})

test('a drawing is told in words, without arrows to nowhere', () => {
  const drawing = checkDrawing({ boxes: [{ id: 'A', label: 'Web server' }, { id: 'B', label: '' }], arrows: [{ from: 'A', to: 'B', label: 'reads' }, { from: 'A', to: 'Z' }] })
  assert.equal(describeDrawing(drawing), 'Box A: Web server\nBox B: (no text)\nArrow: Web server to box B (reads)')
  assert.equal(describeDrawing(checkDrawing({ boxes: 'x' })), '')
})

test('the parts of a story are joined in order, whatever arrows came with it', () => {
  const card = checkCard({ kind: 'diagram', layout: 'story', title: 't', nodes: AB, edges: [{ from: 'b', to: 'a' }] })
  assert.deepEqual(card.edges, [{ from: 'a', to: 'b', label: '' }])
})

test('no comment on the empty headings given at the start, nor twice on one thing', () => {
  const work = { code: 'Situation:\nWhat I did: a timebox', notes: '', drawing: { boxes: [], arrows: [] }, template: 'Situation:\nWhat I did:\n' }
  const on = (quote) => ({ on: 'code', quote, text: 'Why?' })
  assert.deepEqual(checkComments([on('Situation:'), on('a timebox')], work).map((c) => c.quote), ['a timebox'])
  assert.equal(checkComments([on('a timebox'), on('a timebox')], work).length, 1)
  assert.equal(checkComments([on('a timebox')], { ...work, comments: [on('a timebox')] }).length, 0)
})

test('tables get one cell for every column, and a demo needs a page', () => {
  const table = checkCard({ kind: 'table', title: 't', columns: ['', 'Cache'], cells: [['Speed'], ['Cost', 'low', 'extra'], 'x'] })
  assert.deepEqual(table.cells, [['Speed', ''], ['Cost', 'low']])
  assert.equal(checkCard({ kind: 'demo', title: 't', html: 'no page' }), null)
  assert.equal(checkCard({ kind: 'demo', title: 't', html: '<p>Hi</p>' }).html, '<p>Hi</p>')
})

test('a picture is shown before the comments on it are written, a story part by part', () => {
  const node = (id) => ({ id, label: id, detail: '', shape: 'step', mark: false })
  const whole = JSON.stringify({ kind: 'diagram', title: 't', note: '', layout: 'story', nodes: [node('a'), node('b'), node('c')], edges: [], comments: [{ on: 'code' }] })
  const at = (part) => cardSoFar(whole.slice(0, whole.indexOf(part)))
  assert.equal(at('{"id":"b"').card, null)
  assert.deepEqual(at('{"id":"c"').card.nodes.map((n) => n.id), ['a', 'b'])
  assert.equal(at('{"on"').whole, true)
  assert.equal(at('{"on"').card.nodes.length, 3)
  assert.equal(cardSoFar(whole.replace('"story"', '"flow"').slice(0, 200)).card, null)
  for (let i = 0; i <= whole.length; i += 1) cardSoFar(whole.slice(0, i))
})
