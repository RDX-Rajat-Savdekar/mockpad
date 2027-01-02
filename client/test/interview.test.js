import assert from 'node:assert/strict'
import test from 'node:test'
import { INTERVIEW_ROUNDS } from '../src/data/interview/questions.js'
import { loadReports, saveReport } from '../src/utils/interviewReports.js'
import { DEFAULT_SETTINGS, MODES, cleanSettings } from '../src/utils/interviewSettings.js'
import { describeDiagram, mermaidText } from '../src/utils/mermaidText.js'
import { readFileSync } from 'node:fs'
import { QUESTION_TYPES } from '../src/data/interviewGuides.js'
import { ROUND_LIST } from '../src/data/rounds/list.js'
import { LEVELS, ROUND_GUIDES, roundGuide } from '../src/data/roundGuides.js'
import { createRequire } from 'node:module'
import { MAX_QUESTION, SPOKEN_TYPES, firstTypeOf, fromQBank, kindOf } from '../src/utils/interviewQuestion.js'
import { fakeStorage } from './helpers.js'

const node = (id, more) => ({ id, label: id, detail: '', shape: 'step', mark: false, ...more })

test('boxes and arrows become Mermaid text, with ids that cannot clash with its own words', () => {
  const text = mermaidText({ layout: 'flow', nodes: [node('end', { mark: true }), node('b', { shape: 'store', detail: 'keeps links' })], edges: [{ from: 'end', to: 'b', label: 'saves' }] })
  assert.deepEqual(text.split('\n'), ['flowchart TB', 'n0("`**end**`")', 'class n0 now', 'n1[("`**b**', 'keeps links`")]', 'n0 -->|"saves"| n1'])
})

test('nothing in a label can act as Mermaid or HTML', () => {
  const nasty = '"] --> x; <img src=x onerror=1> `**` %%{init}%% click #quot;\nend'
  for (const layout of ['flow', 'story', 'sequence']) {
    const text = mermaidText({ layout, nodes: [node('a', { label: nasty, detail: nasty }), node('b')], edges: [{ from: 'a', to: 'b', label: nasty }] })
    assert.doesNotMatch(text.replaceAll('<br/>', ''), /<|%%\{|click #quot|\] -->|x;\s*<|`\*\*`/)
  }
})

test('a sequence keeps the order of its messages', () => {
  const text = mermaidText({ layout: 'sequence', nodes: [node('user', { shape: 'person' }), node('api')], edges: [{ from: 'user', to: 'api', label: 'open link' }, { from: 'api', to: 'user', label: '' }] })
  assert.deepEqual(text.split('\n'), ['sequenceDiagram', 'actor n0 as user', 'participant n1 as api', 'n0->>n1: open link', 'n1->>n0: then'])
  assert.equal(describeDiagram({ nodes: [node('a', { detail: 'x' }), node('b')], edges: [{ from: 'a', to: 'b', label: '' }] }), 'a: x. b. a to b')
})

test('settings from an older version or edited by hand fall back one by one', () => {
  assert.deepEqual(cleanSettings(null), DEFAULT_SETTINGS)
  assert.deepEqual(cleanSettings({ board: 'float', transcript: 'x', hops: 'yes', patience: 5 }), { ...DEFAULT_SETTINGS, board: 'float' })
  assert.equal(DEFAULT_SETTINGS.mode, 'guided')
  for (const { id, set } of MODES) assert.deepEqual(cleanSettings(set), { ...DEFAULT_SETTINGS, ...set, mode: id })
})

test('who chose the quiet view before there were modes still gets a real interview', () => {
  const real = MODES.find(({ id }) => id === 'real').set
  const { mode, cues, ...before } = { ...DEFAULT_SETTINGS, ...real }
  assert.deepEqual([mode, cues], ['real', false])
  assert.deepEqual(cleanSettings(before), { ...DEFAULT_SETTINGS, ...real })
  assert.equal(cleanSettings({ transcript: 'chat' }).mode, 'guided')
})

test('the page and the interviewer go through the same steps, and every kind of question has a guide', () => {
  const { KINDS, MODES: styles, ROUNDS } = createRequire(import.meta.url)('../../server/interview/prompts.js')
  for (const [kind, { steps, round }] of Object.entries(KINDS)) {
    assert.equal(ROUND_GUIDES[kind].steps.length, steps.length, kind)
    assert.ok(ROUNDS[round])
  }
  for (const round of INTERVIEW_ROUNDS) assert.equal(KINDS[kindOf(round)].round, round.id)
  for (const type of SPOKEN_TYPES) {
    const { round, question } = fromQBank({ id: 'x', type, title: 't', prompt: 'p', examples: [] })
    assert.equal(KINDS[question.kind].round, round.id, type)
  }
  assert.deepEqual(Object.keys(styles), MODES.map(({ id }) => id))
})

test('every guide is complete, and its minutes go forward', () => {
  for (const round of ROUND_LIST) assert.ok(roundGuide(round.guide), round.id)
  assert.equal(roundGuide('discussion'), null)
  for (const [id, guide] of Object.entries(ROUND_GUIDES)) {
    const minutes = guide.steps.map(([, , by]) => by).filter(Boolean)
    assert.deepEqual(minutes, minutes.toSorted((a, b) => a - b), id)
    assert.ok(minutes.every((by) => by <= guide.minutes), id)
    assert.equal(guide.levels.length, LEVELS.length)
    for (const [name, cue] of guide.steps) assert.ok(name && cue.length < 130, `${id}: ${name}`)
  }
})

test('reports: the newest 12 are kept, damaged ones are skipped', () => {
  const items = fakeStorage()
  const report = (startedAt) => ({ startedAt, round: { id: 'coding' }, turns: [], pauses: [], observed: [], comments: [], cards: [], picture: null })
  for (let i = 1; i <= 15; i += 1) assert.equal(saveReport(report(i)), null)
  items.set('mockpad-interview-report-99', '{"startedAt":99}')
  assert.deepEqual(loadReports().map((r) => r.startedAt), [15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4])
})

test('without room for the drawing, the words are still kept', () => {
  fakeStorage({ limit: 2000 })
  const report = { startedAt: 1, round: { id: 'design' }, turns: [], pauses: [], observed: [], comments: [], cards: [], picture: 'x'.repeat(5000) }
  assert.equal(saveReport(report), null)
  assert.equal(loadReports()[0].picture, null)
})

test('every question can be asked', () => {
  for (const round of INTERVIEW_ROUNDS) {
    assert.ok(round.questions.length >= 6)
    for (const { title, text } of round.questions) assert.ok(title && text.length > 10 && text.length < 3000)
    assert.equal(new Set(round.questions.map((q) => q.title)).size, round.questions.length)
  }
})

test('a line that begins like a list is still shown', () => {
  const at = (detail) => mermaidText({ layout: 'flow', nodes: [node('a', { detail }), node('b')], edges: [] }).split('\n')[2]
  assert.equal(at('1. count'), '1#46; count`")')
  assert.equal(at('- count'), '#45; count`")')
  assert.equal(at('count 1.5'), 'count 1.5`")')
})

const qbank = (path) => JSON.parse(readFileSync(new URL(`../public/questions/v1/${path}.json`, import.meta.url)))

test('every spoken QBank question fits an interview, with its notes kept apart', () => {
  let withNotes = 0
  for (const { id, type, hasGuide, hasFollowUps } of qbank('index')) {
    if (!SPOKEN_TYPES.includes(type)) continue
    const { round, question } = fromQBank(qbank(`prompt/${id}`), hasGuide ? qbank(`guide/${id}`) : null, hasFollowUps ? qbank(`followups/${id}`) : null)
    assert.ok(round && question.text.length >= 10 && question.text.length < MAX_QUESTION, id)
    assert.ok(question.starter.length < 2000, id)
    if (hasGuide) {
      withNotes += 1
      assert.ok(question.guide.length > 10 && !question.guide.includes('undefined'), id)
    }
  }
  assert.ok(withNotes > 50)
})

test('each round opens QBank on a kind of its own', () => {
  assert.deepEqual(INTERVIEW_ROUNDS.map((r) => firstTypeOf(r.id)), ['dsa', 'hld', 'behavioral'])
  for (const type of SPOKEN_TYPES) assert.ok(QUESTION_TYPES[type])
})
