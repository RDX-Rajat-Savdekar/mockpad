import { beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import * as Y from 'yjs'
import { fakeStorage } from './helpers.js'
import { recordProject, revealChange, roundOf, startRound } from '../src/components/aicoding/round.js'
import { findProject } from '../src/data/aicoding/projects.js'
import { findRound } from '../src/data/rounds/index.js'
import { cleanProject, projectMarkdown, testSummary } from '../src/utils/projectRecord.js'
import { buildSession, loadSessions, saveSession, sessionMarkdown } from '../src/utils/sessions.js'

const me = { id: 'ann', name: 'Ann' }
const project = findProject('callback-desk')

function start(shared = {}) {
  const doc = new Y.Doc()
  for (const [key, value] of Object.entries(shared)) doc.getMap('shared').set(key, value)
  startRound(doc, project, { 'desk.py': 'a = "```"\n' }, me)
  return doc
}

beforeEach(() => { fakeStorage() })

test('starting a project sets the round, and keeps a timer someone set or started', () => {
  const read = (doc) => ['round', 'interviewType', 'timerDuration', 'questionId'].map((key) => doc.getMap('shared').get(key))
  const minutes = (id) => findRound(id).minutes * 60_000
  const id = `ai-${project.kind}`
  assert.deepEqual(read(start()), [id, 'general', minutes(id), undefined])
  const { minutes: before } = findRound('algorithms')
  assert.deepEqual(read(start({ round: 'algorithms', questionId: 'two-sum', timerDuration: before * 60_000 })), [id, 'general', minutes(id), undefined])
  assert.equal(read(start({ round: 'algorithms', timerDuration: 5000 }))[2], 5000)
  assert.equal(read(start({ round: 'algorithms', timerDuration: before * 60_000, timerRunning: true }))[2], before * 60_000)
})

test('a room without a project has no record', () => {
  assert.equal(recordProject(new Y.Doc()), null)
})

test('the files, tests, timeline and revealed change survive saving', () => {
  const doc = start()
  assert.equal(recordProject(doc).change, null)
  revealChange(doc, { change: { title: 'Languages', text: 'Match callers by language.' }, changeFiles: {} }, me)
  roundOf(doc).set('tests', { outcome: 'finished', output: '', tests: [{ id: 't::a', status: 'passed', message: 'private?', ms: 1 }, { id: 't::b', status: 'failed', message: '', ms: 1 }], by: 'Ann', at: Date.now() })
  const session = buildSession({ doc, roomId: 'r', userId: 'ann', role: 'interviewer', round: findRound('ai-closed'), question: null, project: recordProject(doc) })
  assert.equal(saveSession(session), null)
  const [saved] = loadSessions().sessions
  assert.deepEqual(saved.project.files, [{ path: 'desk.py', text: 'a = "```"\n' }])
  assert.equal(saved.project.change.title, 'Languages')
  assert.equal(testSummary(saved.project.tests), '1 of 2 passed.')
  assert.ok(saved.project.timeline.length >= 2)

  const markdown = sessionMarkdown(saved)
  assert.ok(markdown.startsWith(`# ${project.title}`))
  assert.match(markdown, /### desk\.py\n\n````python\na = "```"/)
  assert.match(markdown, /1 of 2 passed/)
})

test('a damaged record is repaired or dropped', () => {
  assert.equal(cleanProject(null), null)
  assert.equal(cleanProject({ files: [] }), null)
  const clean = cleanProject({ title: 'x', files: [null, { path: 5, text: {} }], tests: { results: 'no' }, timeline: [{ at: 1 }], change: 'no' })
  assert.deepEqual(clean, { title: 'x', change: null, files: [{ path: '', text: '' }], tests: { outcome: '', results: [] }, timeline: [{ at: '', text: '' }] })
  assert.ok(projectMarkdown(clean))
})
