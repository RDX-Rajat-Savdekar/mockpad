import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as Y from 'yjs'
import { diffLines, parseReply } from '../src/components/aicoding/reply.js'
import {
  addToLog, createFile, decideEdit, event, filesOf, isValidPath, logOf, placeEdit, readFiles, readLog, readRound, readTests, revealChange, roundOf, startRound,
} from '../src/components/aicoding/round.js'
import { PROJECTS, findProject } from '../src/data/aicoding/projects.js'

const me = { id: 'u1', name: 'Swift Panda' }
const EDIT = 'FILE: desk.py\n<<<<<<< SEARCH\na = 1\n=======\na = 2\nb = 3\n>>>>>>> REPLACE'

function room(files = { 'desk.py': 'a = 1\nz = 9\n' }) {
  const doc = new Y.Doc()
  startRound(doc, findProject('callback-desk'), files, me)
  return doc
}

test('finds edits among text, in or out of a code block, sharing one file name', () => {
  const second = '<<<<<<< SEARCH\nz = 9\n=======\n>>>>>>> REPLACE'
  const edits = [
    { type: 'edit', path: 'desk.py', search: 'a = 1', replace: 'a = 2\nb = 3' },
    { type: 'edit', path: 'desk.py', search: 'z = 9', replace: '' },
  ]
  assert.deepEqual(parseReply(`Sure.\n\n${EDIT}\n${second}\nDone.`, true), [{ type: 'text', text: 'Sure.' }, ...edits, { type: 'text', text: 'Done.' }])
  assert.deepEqual(parseReply(`**FILE: \`desk.py\`**\n\`\`\`python\n${EDIT.split('\n').slice(1).join('\n')}\n\`\`\``, true), [edits[0]])
})

test('a second divider at the end of an edit is not written to the file', () => {
  const [edit] = parseReply(EDIT.replace('\n>>>>>>>', '\n=======\n>>>>>>>'), true)
  assert.equal(edit.replace, 'a = 2\nb = 3')
})

test('an edit is not offered until all of it has arrived', () => {
  for (let end = EDIT.indexOf('SEARCH') + 7; end < EDIT.length; end++) {
    assert.deepEqual(parseReply(EDIT.slice(0, end), true).map((p) => p.type), ['writing'])
  }
})

test('the closed round never gets edits', () => {
  assert.ok(parseReply(EDIT, false).every((part) => part.type === 'text'))
})

test('a diff keeps the lines both sides share', () => {
  assert.deepEqual(diffLines('a\nb\nc', 'a\nx\nc').map(({ sign, text }) => sign + text), [' a', '-b', '+x', ' c'])
  assert.deepEqual(diffLines('', 'a').map(({ sign }) => sign), ['+'])
})

test('an edit is only placed where it fits exactly once', () => {
  const files = { 'a.py': 'x = 1\ny = 2\nx = 1\n' }
  const at = (edit) => placeEdit(files, { path: 'a.py', replace: '', ...edit })
  assert.deepEqual(at({ search: 'y = 2' }), { at: 6, line: 2 })
  assert.match(at({ search: 'x = 1' }).problem, /more than once/)
  assert.match(at({ search: 'gone' }).problem, /has changed/)
  assert.match(at({ search: '' }).problem, /already exists/)
  assert.match(at({ search: 'x', path: '../a.py' }).problem, /no file name/)
  assert.deepEqual(at({ search: '', path: 'new.py' }), { at: 0, isNew: true })
})

test('accepting changes the file, rejecting does not, and both are recorded', () => {
  const doc = room()
  const edit = parseReply(EDIT, true)[0]
  decideEdit(doc, { replyId: 'r', index: 0, edit, accepted: false }, me)
  assert.equal(filesOf(doc).get('desk.py').toString(), 'a = 1\nz = 9\n')
  decideEdit(doc, { replyId: 'r', index: 1, edit, accepted: true }, me)
  assert.equal(filesOf(doc).get('desk.py').toString(), 'a = 2\nb = 3\nz = 9\n')
  decideEdit(doc, { replyId: 'r', index: 2, edit, accepted: true }, me) // no longer fits
  const log = readLog(logOf(doc).toJSON()).filter((e) => e.type === 'decision')
  decideEdit(doc, { replyId: 'r', index: 3, edit: null, accepted: true }, me) // closed round
  assert.equal(readLog(logOf(doc).toJSON()).at(-1).index, 3)
  assert.deepEqual(log.map((e) => [e.index, e.accepted, e.text]), [[0, false, 'desk.py'], [1, true, 'desk.py']])
})

test('file names stay inside the project', () => {
  for (const path of ['a.py', 'lockers/__init__.py', 'tests/test_a.py']) assert.ok(isValidPath(path), path)
  for (const path of ['../a.py', '/a.py', 'a/../b.py', 'a//b.py', '.env', 'a.sh', 'a b.py', '', null, 'x.py/y.py', `${'x'.repeat(90)}.py`]) assert.ok(!isValidPath(path), String(path))
  const doc = room()
  assert.match(createFile(doc, 'desk.py'), /already/)
  assert.equal(createFile(doc, 'store.py'), null)
  for (let i = 0; i < 30; i++) createFile(doc, `f${i}.py`)
  assert.equal(filesOf(doc).size, 25)
})

test('the log drops its oldest entries instead of growing without end', () => {
  const doc = room()
  for (let i = 0; i < 320; i++) addToLog(doc, event('question', me, { text: `q${i}` }))
  assert.equal(logOf(doc).length, 300)
  for (let i = 0; i < 40; i++) addToLog(doc, new Y.Map(Object.entries({ id: `r${i}`, type: 'reply', text: new Y.Text('x'.repeat(16_000)) })))
  assert.ok(JSON.stringify(logOf(doc).toJSON()).length < 260_000)
  assert.equal(readLog(logOf(doc).toJSON()).at(-1).id, 'r39')
})

test('starting again clears the last round', () => {
  const doc = room()
  revealChange(doc, { change: { title: 't', text: 'x' }, changeFiles: { 'tests/test_more.py': '' } }, me)
  roundOf(doc).set('tests', { tests: [] })
  startRound(doc, findProject('tide-watch'), { 'a.py': '1' }, me)
  assert.deepEqual(filesOf(doc).toJSON(), { 'a.py': '1' })
  assert.deepEqual(Object.keys(roundOf(doc).toJSON()).sort(), ['current', 'step'])
  assert.equal(logOf(doc).length, 1)
})

test('nonsense written by another browser is ignored', () => {
  assert.equal(readRound({ current: { projectId: '__proto__' } }), null)
  assert.equal(readRound({ current: 5 }), null)
  const round = readRound({ current: { projectId: 'tide-watch', startedAt: {} }, step: 99, change: { title: {}, text: [] } })
  assert.deepEqual([round.step, round.startedAt, round.change], [3, 0, { title: '', text: '' }])
  const files = new Y.Doc().getMap('f')
  for (const [path, value] of [['a.py', new Y.Text('ok')], ['b.py', 5], ['c.py', 'plain'], ['d.py', new Y.Map()], ['../e.py', new Y.Text('x')]]) files.set(path, value)
  assert.deepEqual(readFiles(files), { 'a.py': 'ok' })
  assert.deepEqual(readLog([null, 5, {}, { id: 'a', name: {} }]).map((e) => e.name), ['Someone'])
  assert.equal(readTests('x'), null)
  assert.deepEqual(readTests({ tests: [null, { id: 'a', message: {} }] }).tests, [{ id: 'a', status: '', message: '' }])
  const huge = readTests({ output: 'x'.repeat(1e6), error: 'x'.repeat(1e6), tests: Array(5000).fill({ id: 'i'.repeat(1e4), status: 's'.repeat(1e4), message: 'm'.repeat(1e4) }) })
  assert.ok(JSON.stringify(huge).length < 120_000)
})

test('nothing for the interviewer is in the part everyone loads', () => {
  const shown = JSON.stringify(PROJECTS)
  for (const hidden of ['Cause:', 'wait_for', 'stranded', 'Spanish']) assert.ok(!shown.includes(hidden), hidden)
  assert.ok(PROJECTS.every((project) => !('change' in project) && !('notes' in project)))
})
