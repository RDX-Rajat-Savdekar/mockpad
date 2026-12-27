// The shared state of an AI coding round. All of it is in types of its own, so rooms
// that also have older tabs open keep working:
//
//   getMap('aiRound')   current { projectId, startedAt }, step, change { title, text },
//                       tests (last result), testRunner { client, name }, unlockedAt
//   getMap('aiFiles')   path → Y.Text
//   getArray('aiLog')   what happened, oldest first: objects with a `type`, and a Y.Map
//                       for each reply, whose Y.Text grows as the answer arrives
//
// Anyone in the room can write anything here, so everything read from it is checked.
import * as Y from 'yjs'
import { findProject } from '../../data/aicoding/projects.js'
import { findRound } from '../../data/rounds/index.js'
import { asText } from '../../utils/sharedValues.js'

export const MAX_FILES = 25
export const MAX_FILE_CHARS = 30_000
export const MAX_QUESTION_CHARS = 4000
const MAX_LOG_ENTRIES = 300
const MAX_LOG_CHARS = 250_000
const MAX_TESTS = 200
const MAX_TEST_CHARS = 30_000 // all messages together
const MAX_OUTPUT_CHARS = 6000

const PATH = /^(?:[A-Za-z0-9_-]+\/){0,4}[A-Za-z0-9_-]+\.(?:py|md|txt|csv|json)$/
export const isValidPath = (path) => typeof path === 'string' && path.length <= 80 && PATH.test(path)

export const roundOf = (doc) => doc.getMap('aiRound')
export const filesOf = (doc) => doc.getMap('aiFiles')
export const logOf = (doc) => doc.getArray('aiLog')

const asCount = (value) => (Number.isFinite(value) ? value : 0)

export function readRound(json) {
  const project = findProject(json.current?.projectId)
  if (!project) return null
  const step = Number.isInteger(json.step) ? Math.min(Math.max(json.step, 0), project.steps.length - 1) : 0
  const change = json.change ? { title: asText(json.change.title), text: asText(json.change.text) } : null
  return { project, step, change, startedAt: asCount(json.current.startedAt) }
}

// Path → text. Takes the map of files itself, because only a Y.Text can be edited.
export function readFiles(files) {
  return Object.fromEntries(
    [...files.entries()]
      .filter(([path, value]) => isValidPath(path) && value instanceof Y.Text)
      .map(([path, value]) => [path, value.toString()])
      .sort(([a], [b]) => a.localeCompare(b)),
  )
}

export function readLog(json) {
  return json.slice(-MAX_LOG_ENTRIES).filter((entry) => asText(entry?.id)).map((entry) => ({
    id: entry.id,
    type: asText(entry.type),
    name: asText(entry.name, 'Someone'),
    text: asText(entry.text),
    at: asCount(entry.at),
    // replies
    status: asText(entry.status),
    error: asText(entry.error),
    client: entry.client,
    // decisions
    replyId: entry.replyId,
    index: entry.index,
    accepted: entry.accepted === true,
    // test runs and pastes
    outcome: asText(entry.outcome),
    passed: asCount(entry.passed),
    failed: asCount(entry.failed),
    lines: asCount(entry.lines),
  }))
}

// Used on the way in as well as on the way out: the sandbox has limits too, but the
// code it runs can break them, and the server drops anyone who sends more than 2 MB.
export function readTests(value) {
  if (!Array.isArray(value?.tests)) return null
  let left = MAX_TEST_CHARS
  return {
    outcome: asText(value.outcome).slice(0, 20),
    error: asText(value.error).slice(0, 300),
    output: asText(value.output).slice(-MAX_OUTPUT_CHARS),
    tests: value.tests.slice(0, MAX_TESTS).filter((t) => asText(t?.id)).map((t) => {
      const message = asText(t.message).slice(0, left)
      left -= message.length
      return { id: t.id.slice(0, 300), status: asText(t.status).slice(0, 20), message }
    }),
  }
}

const size = (entry) => JSON.stringify(entry instanceof Y.Map ? entry.toJSON() : entry).length

export function addToLog(doc, entry) {
  const log = logOf(doc)
  doc.transact(() => {
    log.push([entry])
    let drop = Math.max(0, log.length - MAX_LOG_ENTRIES)
    let chars = log.toArray().slice(drop).reduce((sum, e) => sum + size(e), 0)
    while (chars > MAX_LOG_CHARS && drop < log.length - 1) chars -= size(log.get(drop++))
    if (drop) log.delete(0, drop)
  })
}

export const event = (type, me, extra) => ({ id: crypto.randomUUID(), type, by: me.id, name: me.name, at: Date.now(), ...extra })

export function startRound(doc, project, starterFiles, me) {
  const files = filesOf(doc)
  const round = roundOf(doc)
  const log = logOf(doc)
  doc.transact(() => {
    files.clear()
    for (const [path, content] of Object.entries(starterFiles)) files.set(path, new Y.Text(content))
    for (const key of ['change', 'tests', 'testRunner']) round.delete(key)
    round.set('step', 0)
    round.set('current', { projectId: project.id, startedAt: Date.now() })
    log.delete(0, log.length)
    addToLog(doc, event('start', me))
    setRoomRound(doc.getMap('shared'), `ai-${project.kind}`)
  })
}

// Gives the room the guide, scorecard and time of this round. A question chosen for an
// earlier round would otherwise still decide those. A time someone set is kept.
function setRoomRound(shared, id) {
  const { roomType, minutes } = findRound(id)
  const before = findRound(shared.get('round'))
  const untouched = !shared.has('timerDuration') || shared.get('timerDuration') === before?.minutes * 60_000
  const started = shared.get('timerRunning') === true || shared.get('timerElapsed') > 0
  shared.set('round', id)
  shared.set('interviewType', roomType)
  if (untouched && !started) shared.set('timerDuration', minutes * 60_000)
  for (const key of ['questionId', 'questionFollowUps']) shared.delete(key)
}

export function setStep(doc, step, stepName, me) {
  doc.transact(() => {
    roundOf(doc).set('step', step)
    addToLog(doc, event('step', me, { text: stepName }))
  })
}

export function revealChange(doc, { change, changeFiles }, me) {
  doc.transact(() => {
    roundOf(doc).set('change', change)
    for (const [path, content] of Object.entries(changeFiles)) filesOf(doc).set(path, new Y.Text(content))
    addToLog(doc, event('reveal', me, { text: change.title }))
  })
}

// Returns why the file cannot be created, or null once it is.
export function createFile(doc, path, content = '') {
  const files = filesOf(doc)
  if (!isValidPath(path)) return 'Use letters, numbers, - and _, ending in .py, .md, .txt, .csv or .json.'
  if (files.has(path)) return 'There is already a file with that name.'
  if (files.size >= MAX_FILES) return `A project can have at most ${MAX_FILES} files.`
  files.set(path, new Y.Text(content))
  return null
}

const FILE_TEST = /(^|\/)(test_[^/]*|[^/]*_test|conftest)\.py$/
export const isTestFile = (path) => FILE_TEST.test(path)

// Where an edit would go: { at, path } or { problem }.
export function placeEdit(files, { path, search, replace }) {
  if (!isValidPath(path)) return { problem: 'This edit has no file name that can be used here.' }
  const current = files[path]
  if (!search) {
    if (current) return { problem: 'This would create a file that already exists.' }
    return Object.keys(files).length >= MAX_FILES ? { problem: 'The project has too many files.' } : { at: 0, isNew: true }
  }
  if (current === undefined) return { problem: 'This file is not in the project.' }
  const at = current.indexOf(search)
  if (at === -1) return { problem: 'The file has changed, so this edit no longer fits.' }
  if (current.indexOf(search, at + 1) !== -1) return { problem: 'These lines appear more than once, so it is unclear where the edit goes.' }
  if (current.length - search.length + replace.length > MAX_FILE_CHARS) return { problem: 'The file would become too large.' }
  return { at, line: current.slice(0, at).split('\n').length }
}

export function decideEdit(doc, { replyId, index, edit, accepted }, me) {
  const files = filesOf(doc)
  doc.transact(() => {
    if (accepted && edit) { // a closed round has no edit, only whether an idea was used
      const place = placeEdit(readFiles(files), edit)
      if (place.problem) return
      if (place.isNew) files.set(edit.path, new Y.Text(edit.replace))
      else {
        const file = files.get(edit.path)
        file.delete(place.at, edit.search.length)
        file.insert(place.at, edit.replace)
      }
    }
    addToLog(doc, event('decision', me, { replyId, index, accepted, text: edit?.path ?? '' }))
  })
}

export function clock(ms) {
  const seconds = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

const short = (text) => (text.length > 160 ? `${text.slice(0, 160)}…` : text)

// What happened, in words, or null for entries that are not events.
export function describe(entry, kind) {
  switch (entry.type) {
    case 'start': return `${entry.name} started the round`
    case 'step': return `${entry.name} moved to “${entry.text}”`
    case 'question': return `${entry.name} asked: ${short(entry.text)}`
    case 'decision':
      if (kind === 'closed') return `${entry.name} ${entry.accepted ? 'used' : 'did not use'} a suggestion`
      return `${entry.name} ${entry.accepted ? 'accepted' : 'rejected'} an edit to ${entry.text}`
    case 'tests':
      if (entry.outcome !== 'finished') return `${entry.name} ran the tests, which ended early (${entry.outcome})`
      return `${entry.name} ran the tests: ${entry.passed} passed, ${entry.failed} failed`
    case 'reveal': return `${entry.name} revealed the changed requirement`
    case 'paste': return `${entry.name} pasted ${entry.lines} line${entry.lines === 1 ? '' : 's'}`
    default: return null
  }
}

// Everything worth keeping of the round, or null when no project was started. It reads only
// the shared document, which never holds the reference solution or the interviewer's notes.
export function recordProject(doc) {
  const roundJson = roundOf(doc).toJSON()
  const round = readRound(roundJson)
  if (!round) return null
  const tests = readTests(roundJson.tests)
  return {
    title: round.project.title,
    change: round.change,
    files: Object.entries(readFiles(filesOf(doc))).map(([path, text]) => ({ path, text })),
    tests: tests && { outcome: tests.outcome, results: tests.tests.map(({ id, status }) => ({ id, status })) },
    timeline: readLog(logOf(doc).toJSON()).flatMap((entry) => {
      const text = describe(entry, round.project.kind)
      return text ? [{ at: clock(entry.at - round.startedAt), text }] : []
    }),
  }
}
