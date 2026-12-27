import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { currentRound, findRound, guideFor, ROUNDS } from '../src/data/rounds/index.js'
import { roundPath } from '../src/data/rounds/list.js'
import { GUIDES, QUESTION_TYPES, ROOM_TYPE_GUIDES } from '../src/data/interviewGuides.js'
import { drillCount, drillUrl, VIDEOS } from '../src/data/videos.js'

const STORED_TYPES = ['leetcode', 'system-design', 'behavioral', 'general']

test('every round is complete and uses a stored interview type', () => {
  assert.equal(ROUNDS.length, 7)
  assert.equal(new Set(ROUNDS.map((r) => r.id)).size, 7)
  assert.equal(new Set(ROUNDS.map((r) => r.guide)).size, 7)
  for (const round of ROUNDS) {
    assert.ok(STORED_TYPES.includes(round.roomType), round.id)
    assert.equal(QUESTION_TYPES[round.questionType].guide, round.guide, round.id)
    assert.equal(round.phases.at(-1).end, round.minutes, `${round.id} timer and phases`)
    assert.ok(round.phases.every((phase, i) => phase.end > (round.phases[i - 1]?.end ?? 0)))
    assert.ok(round.tools.includes(round.firstTab), round.id)
    assert.equal(typeof round.ai, 'boolean')
    assert.ok(round.scorecard.length >= 4 && round.scorecard.length <= 5)
    assert.equal(new Set(round.scorecard.map((s) => s.id)).size, round.scorecard.length)
    for (const skill of round.scorecard) {
      assert.equal(skill.levels.length, 4)
      assert.ok(skill.levels.every(Boolean))
    }
  }
})

test('a room link names the round and keeps the old type parameter', () => {
  assert.equal(roundPath('abc', findRound('debugging')), '/room/abc?lang=python&type=leetcode&round=debugging')
})

test('rooms without a round keep the guide they had before', () => {
  for (const type of STORED_TYPES) assert.equal(guideFor({ interviewType: type }), ROOM_TYPE_GUIDES[type])
  for (const [type, { guide, roomType }] of Object.entries(QUESTION_TYPES)) {
    assert.equal(guideFor({ questionType: type, interviewType: roomType }), guide)
  }
  assert.equal(guideFor({ interviewType: 'something-else' }), 'discussion')
  assert.equal(guideFor({ interviewType: 'constructor', startedAs: '__proto__' }), 'discussion')
})

test('the round follows the question, then how the room started, then its type', () => {
  assert.equal(currentRound({ startedAs: 'debugging', interviewType: 'leetcode' }).id, 'debugging')
  assert.equal(currentRound({ startedAs: 'debugging', interviewType: 'behavioral' }).id, 'behavioral')
  assert.equal(currentRound({ startedAs: 'system-design', interviewType: 'system-design', questionType: 'lld' }).id, 'low-level-design')
  assert.equal(currentRound({ startedAs: 'ai-open', interviewType: 'general' }).id, 'ai-open')
  assert.equal(currentRound({ interviewType: 'general' }).id, 'technical')
  assert.ok(Object.values(QUESTION_TYPES).every(({ guide }) => GUIDES[guide]))
})

test('MockPad’s own prompts are marked and complete', () => {
  const read = (path) => JSON.parse(readFileSync(new URL(`../public/questions/v1/${path}.json`, import.meta.url)))
  const own = read('index').filter((q) => q.source === 'MockPad')
  assert.equal(own.length, 6)
  for (const { id } of own) {
    assert.equal(read(`prompt/${id}`).source, 'MockPad')
    assert.equal(read(`prompt/${id}`).lookFor, undefined, 'notes stay out of the candidate’s file')
    assert.ok(read(`guide/${id}`).lookFor.length >= 4)
    assert.ok(read(`followups/${id}`).length >= 3)
  }
  assert.equal(existsSync(new URL('../public/questions/v1/prompt/palo-decision-gate.json', import.meta.url)), false)
})

test('videos link to real drill pages', () => {
  assert.deepEqual(VIDEOS.map(drillCount), [26, 23, 23, 25, 14, 14])
  assert.equal(drillUrl(VIDEOS[3]), 'https://rdx-rajat-savdekar.github.io/QBank/pydrills/19-classes/cls-01/')
  assert.ok(VIDEOS.every(({ id }) => /^[\w-]{11}$/.test(id)))
})
