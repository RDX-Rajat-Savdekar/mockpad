import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import * as Y from 'yjs'
import { fakeStorage } from './helpers.js'
import { findRound } from '../src/data/rounds/index.js'
import { cleanScorecard, clearDrafts, getDraft, setDraft, SHARED_PREFIX } from '../src/utils/scorecard.js'
import {
  buildSession, deleteSession, exportSessions, formatDuration, hasEarlierCopy, loadSessions, progressByRound, saveSession, sessionMarkdown,
} from '../src/utils/sessions.js'

const round = findRound('behavioral')
const card = { round: 'behavioral', from: 'Ann', about: ['bob'], scores: { ownership: 3 }, strengths: 'Clear', workOn: 'Numbers' }
const question = { id: 'q', title: 'A conflict' }

function room(roomId, set = {}) {
  const doc = new Y.Doc()
  Object.entries(set).forEach(([key, value]) => doc.getMap('shared').set(key, value))
  return { doc, roomId, userId: 'bob', role: 'interviewee', round, question: null }
}

let items
beforeEach(() => { items = fakeStorage() })

test('a shared scorecard is checked before it is shown', () => {
  assert.equal(cleanScorecard(null), null)
  assert.equal(cleanScorecard({ round: '__proto__' }), null)
  const clean = cleanScorecard({ ...card, from: 5, about: 'x', scores: { ownership: 9, conflict: 2, growth: '4', evil: 1 }, strengths: 'x'.repeat(9000), workOn: {} })
  assert.deepEqual(clean.scores, { conflict: 2 })
  assert.equal(clean.from, 'Interviewer')
  assert.deepEqual(clean.about, [])
  assert.equal(clean.strengths.length, 2000)
  assert.equal(clean.workOn, '')
})

test('a draft survives a refresh, stays out of the shared document and clears', () => {
  const { doc } = room('r1')
  setDraft('r1', 'behavioral', { scores: { growth: 2 } })
  setDraft('r1', 'behavioral', { workOn: 'Results' })
  assert.deepEqual(JSON.parse(items.get('mockpad-scorecard-r1:behavioral')).scores, { growth: 2 })
  assert.equal(doc.getMap('shared').size, 0)
  clearDrafts('other')
  assert.equal(getDraft('r1', 'behavioral').workOn, 'Results')
  clearDrafts('r1')
  assert.deepEqual(getDraft('r1', 'behavioral').scores, {})
})

test('drafts older than a week are removed', () => {
  items.set('mockpad-scorecard-old:behavioral', JSON.stringify({ at: Date.now() - 8 * 86_400_000 }))
  items.set('mockpad-scorecard-new:behavioral', JSON.stringify({ at: Date.now() }))
  clearDrafts()
  assert.deepEqual([...items.keys()], ['mockpad-scorecard-new:behavioral'])
})

test('a draft that cannot be stored is kept in memory and says so', () => {
  fakeStorage({ blocked: true })
  setDraft('r2', 'behavioral', { strengths: 'Calm' })
  assert.equal(getDraft('r2', 'behavioral').strengths, 'Calm')
  assert.equal(getDraft('r2', 'behavioral').problem, 'blocked')
})

test('an empty room is not saved', () => {
  assert.equal(buildSession(room('r3')), null)
})

test('keeps the code, the question, the time and the shared scorecard', () => {
  const at = room('r4', { timerElapsed: 120_000, language: 'python', [`${SHARED_PREFIX}ann`]: card })
  at.question = question
  at.doc.getText('monaco').insert(0, 'print(1)')
  at.doc.getText('requirements').insert(0, 'Fast')
  const session = buildSession(at)
  assert.equal(saveSession(session), null)
  assert.equal(saveSession(session), null) // the same room again replaces it
  const { sessions } = loadSessions()
  assert.equal(sessions.length, 1)
  assert.equal(sessions[0].timeMs, 120_000)
  assert.equal(sessions[0].code, 'print(1)')
  assert.deepEqual(sessions[0].question, question)
  assert.equal(sessions[0].scorecards[0].aboutMe, true)
  const text = sessionMarkdown(sessions[0])
  assert.match(text, /Ownership: 3 of 4/)
  assert.match(text, /Ambiguity: not scored/)
  assert.equal(JSON.parse(exportSessions(sessions)).sessions.length, 1)
  deleteSession(sessions[0].id)
  assert.equal(loadSessions().sessions.length, 0)
})

test('an untimed session says so', () => {
  const at = room('r5')
  at.question = question
  assert.equal(buildSession(at).timeMs, null)
  assert.equal(formatDuration(null), 'not timed')
})

test('an unshared draft goes only into its author’s copy, once', () => {
  setDraft('r6', 'behavioral', { scores: card.scores, strengths: card.strengths, workOn: card.workOn })
  const mine = buildSession({ ...room('r6'), userId: 'ann', role: 'interviewer' })
  assert.deepEqual(mine.scorecards.map((c) => [c.mine, c.shared, c.aboutMe]), [[true, false, false]])
  const shared = buildSession({ ...room('r6', { [`${SHARED_PREFIX}ann`]: card }), userId: 'ann', role: 'interviewer' })
  assert.deepEqual(shared.scorecards.map((c) => [c.mine, c.shared]), [[true, true]])
})

test('swapped roles: the scorecard about me counts, the one I wrote does not', () => {
  const at = room('r7', { [`${SHARED_PREFIX}ann`]: card, [`${SHARED_PREFIX}bob`]: { ...card, about: ['ann'] } })
  const { scorecards } = buildSession({ ...at, role: 'interviewer' })
  assert.deepEqual(scorecards.map((c) => [c.mine, c.aboutMe]).sort(), [[false, true], [true, false]])
})

test('damaged entries do not hide the others', () => {
  const at = room('r8')
  at.question = question
  saveSession(buildSession(at))
  items.set('mockpad-session-bad', '{')
  items.set('mockpad-session-odd', '{"id":"else","savedAt":1}')
  const { sessions, damaged } = loadSessions()
  assert.equal(sessions.length, 1)
  assert.deepEqual(damaged.sort(), ['bad', 'odd'])
})

test('full or blocked storage is reported, not thrown', () => {
  const at = room('r9')
  at.question = question
  const session = buildSession(at)
  fakeStorage({ limit: 100 })
  assert.equal(saveSession(session), 'full')
  fakeStorage({ blocked: true })
  assert.equal(saveSession(session), 'blocked')
  assert.deepEqual(loadSessions(), { sessions: [], damaged: [] })
})

test('progress waits for three scored sessions about this person', () => {
  const session = (n, extra) => ({ id: `s${n}`, savedAt: n, scorecards: [{ ...card, scores: { ownership: n }, mine: false, aboutMe: true, ...extra }] })
  assert.deepEqual(progressByRound([]), [])
  assert.deepEqual(progressByRound([session(2), session(1)])[0].skills, [])
  assert.deepEqual(progressByRound([session(3, { aboutMe: false, mine: true }), session(2), session(1)])[0].count, 2)
  const [progress] = progressByRound([session(3), session(2), session(1)])
  assert.deepEqual(progress.skills, [{ id: 'ownership', label: 'Ownership', scores: [1, 2, 3] }])
})

test('code that contains a fence cannot break out of the download', () => {
  const at = room('r10')
  at.doc.getText('monaco').insert(0, '```\n# not a heading')
  assert.match(sessionMarkdown(buildSession(at)), /````\n```\n# not a heading\n````\n$/)
})

test('wrong types in any shared value never break a scorecard, a saved copy or a round', () => {
  const wrong = [null, 0, -1, NaN, Infinity, true, '', 'x', [], [null], {}, { scores: null }, { round: {} }, { round: 'behavioral', scores: [3], about: { a: 1 } }, { round: 'behavioral', scores: { ownership: '3', conflict: 2.5 } }, 'x'.repeat(100_000)]
  const keys = ['round', 'questionId', 'interviewType', 'language', 'roles', 'timerElapsed', 'timerStartedAt', 'timerRunning', `${SHARED_PREFIX}eve`, SHARED_PREFIX]
  for (const [i, value] of wrong.entries()) {
    for (const key of keys) {
      const at = room(`w${i}`, { timerRunning: true, timerStartedAt: 5, [key]: value })
      at.question = question
      const session = buildSession(at)
      assert.ok(session.timeMs === null || Number.isFinite(session.timeMs), `${key} ${JSON.stringify(value)?.slice(0, 40)}`)
      assert.equal(typeof session.language, 'string')
      assert.ok(session.language.length <= 20)
      assert.ok(session.scorecards.every((c) => Object.keys(c.scores).length === 0))
      assert.ok(findRound(value) === undefined)
      sessionMarkdown(session)
      progressByRound([session])
    }
  }
})

test('a shared text holding something other than text is still readable', () => {
  const at = room('embed')
  const text = at.doc.getText('requirements')
  text.insert(0, 'ab')
  text.insertEmbed(1, { image: 'x' })
  assert.equal(buildSession(at).requirements, 'ab')
})

const shape = (id, more) => ({ id, type: 'rectangle', x: 0, y: 0, width: 5, height: 5, angle: 0, version: 1, versionNonce: 1, groupIds: [], index: id, ...more })

test('keeps the drawing and the notes, without deleted or broken shapes', () => {
  const at = room('r10', { 'sharedNotes-ann': { name: 'Ann', role: 'interviewer', text: 'Ask about scale' }, 'sharedNotes-bob': { name: 'Bob', text: 'mine' } })
  const board = at.doc.getMap('whiteboardElements')
  board.set('b', shape('b'))
  board.set('a', shape('a'))
  board.set('gone', shape('gone', { isDeleted: true }))
  board.set('bad', { id: 'bad' })
  const session = buildSession({ ...at, privateNotes: 'Remember caching' })
  assert.deepEqual(session.board.map(({ id }) => id), ['a', 'b'])
  assert.deepEqual(session.notes, [{ name: 'You', text: 'Remember caching' }, { name: 'Ann', text: 'Ask about scale' }])
  assert.match(sessionMarkdown(session), /Notes from Ann/)
  saveSession(session)
  assert.equal(loadSessions().sessions[0].board.length, 2)
})

test('a drawing too large to keep is left out, and the rest is saved', () => {
  const at = room('r11')
  at.doc.getText('monaco').insert(0, 'x = 1')
  at.doc.getMap('whiteboardElements').set('a', shape('a', { link: 'x'.repeat(500_000) }))
  const session = buildSession(at)
  assert.equal(session.code, 'x = 1')
  assert.deepEqual([session.board.length, session.boardLeftOut], [0, true])
})

test('a room opened again under the same link does not replace the earlier copy', () => {
  const before = room('r12', { openedAt: 1000 })
  before.doc.getText('monaco').insert(0, 'old')
  saveSession(buildSession(before))
  const after = room('r12', { openedAt: 2000 })
  assert.equal(hasEarlierCopy('r12', after.doc), true)
  assert.equal(hasEarlierCopy('r12', before.doc), false)
  assert.equal(hasEarlierCopy('r1', after.doc), false)
  after.doc.getText('monaco').insert(0, 'new')
  saveSession(buildSession(after))
  assert.deepEqual(loadSessions().sessions.map(({ code }) => code).sort(), ['new', 'old'])
  assert.equal(hasEarlierCopy('r12', after.doc), false) // seen already
})
