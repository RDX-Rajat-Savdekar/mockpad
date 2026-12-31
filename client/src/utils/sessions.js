import { findRound } from '../data/rounds/index.js'
import { SCORE_WORDS } from '../data/rounds/scorecards.js'
import { keysWithPrefix, readJson, removeKey, writeJson } from './browserStore.js'
import { cleanText, isObject } from './clean.js'
import { cleanProject, fenced, projectMarkdown } from './projectRecord.js'
import { asNote, asText } from './sharedValues.js'
import { isDrawable } from './whiteboardSync.js'
import { cleanScorecard, getDraft, hasContent, sameScorecard, sharedScorecards } from './scorecard.js'

// One storage entry per person and room, so saving twice updates it and one damaged entry
// cannot take the others with it.
const PREFIX = 'mockpad-session-'
const MAX_CODE = 200_000
const MAX_NOTES = 20_000
const MAX_BOARD = 400_000 // characters of JSON; browsers give a site about 5 million in all
// Fewer than this and a trend would be guesswork.
export const MIN_FOR_PROGRESS = 3

export function elapsedMs(sharedMap) {
  const number = (key) => (Number.isFinite(sharedMap.get(key)) ? sharedMap.get(key) : 0)
  const startedAt = number('timerStartedAt')
  const running = sharedMap.get('timerRunning') === true && startedAt
  const elapsed = Math.max(0, number('timerElapsed'))
  return elapsed + (running ? Math.max(0, Date.now() - startedAt) : 0)
}

// A room can be opened again under the same link after it was cleared. This tells the two
// apart, so the new one never takes the place of the old one's copy.
const openedAt = (doc) => {
  const at = doc.getMap('shared').get('openedAt')
  return Number.isFinite(at) ? at : null
}

function readBoard(doc) {
  const board = []
  doc.getMap('whiteboardElements').forEach((element, id) => {
    if (isDrawable(element, id) && !element.isDeleted) board.push(element)
  })
  return board.sort((a, b) => (a.index < b.index ? -1 : 1))
}

function readNotes(sharedMap, userId, privateNotes) {
  const notes = privateNotes.trim() ? [{ name: 'You', text: privateNotes }] : []
  sharedMap.forEach((value, key) => {
    const note = key.startsWith('sharedNotes-') && key !== `sharedNotes-${userId}` && asNote(value)
    if (note && note.text.trim()) notes.push({ name: note.name, text: note.text })
  })
  return notes
}

// True when this browser has a copy of an earlier room under the same link, and none of
// this one. Copies from before rooms had an opening time cannot tell.
export function hasEarlierCopy(roomId, doc) {
  const prefix = `${PREFIX}${roomId}.`
  const times = keysWithPrefix(prefix).map((key) => Number(key.slice(prefix.length).split('.')[1])).filter(Boolean)
  return times.length > 0 && !times.includes(openedAt(doc))
}

// Reads the room as it is now. Null when there is nothing worth keeping. `project` is the
// record of an AI coding round, if there was one.
export function buildSession({ doc, roomId, userId, role, round, question, project = null, privateNotes = '' }) {
  const sharedMap = doc.getMap('shared')
  const shared = sharedScorecards(sharedMap)
  const scorecards = shared.map(({ userId: author, about, ...card }) => ({
    ...card,
    shared: true,
    mine: author === userId,
    // People can swap roles, so who a scorecard is about is settled when it is shared.
    aboutMe: author !== userId && (about.includes(userId) || role === 'interviewee'),
  }))
  // The draft goes only into the copy of the person who wrote it.
  const draft = getDraft(roomId, round.id)
  const mine = scorecards.find((card) => card.mine)
  if (hasContent(draft) && !(mine && sameScorecard(mine, draft))) {
    const { scores, strengths, workOn } = draft
    scorecards.push({ round: round.id, from: 'You', scores, strengths, workOn, shared: false, mine: true, aboutMe: false })
  }

  const session = {
    // Two people can share one browser, in two tabs, and each has their own copy.
    id: [roomId, userId.slice(0, 8), openedAt(doc)].filter(Boolean).join('.'),
    savedAt: Date.now(),
    round: round.id,
    role,
    question: question ? { id: question.id, title: question.title } : null,
    timeMs: elapsedMs(sharedMap) || null,
    language: asText(sharedMap.get('language')),
    code: doc.getText('monaco').toString(),
    requirements: doc.getText('requirements').toString(),
    estimates: doc.getText('estimates').toString(),
    project,
    notes: readNotes(sharedMap, userId, privateNotes),
    board: readBoard(doc),
    scorecards,
  }
  const empty = !question && !project && !scorecards.length && !session.code.trim() && !session.requirements.trim() && !session.estimates.trim() && !session.board.length && !session.notes.length
  return empty ? null : cleanSession(session)
}

function cleanSession(value) {
  if (!isObject(value) || typeof value.id !== 'string' || !Number.isFinite(value.savedAt)) return null
  const question = isObject(value.question) ? { id: cleanText(value.question.id, 100), title: cleanText(value.question.title, 200) } : null
  return {
    id: value.id,
    savedAt: value.savedAt,
    round: findRound(value.round) ? value.round : 'technical',
    role: cleanText(value.role, 20),
    question,
    timeMs: value.timeMs > 0 && Number.isFinite(value.timeMs) ? value.timeMs : null,
    language: cleanText(value.language, 20),
    code: cleanText(value.code, MAX_CODE),
    requirements: cleanText(value.requirements, MAX_NOTES),
    estimates: cleanText(value.estimates, MAX_NOTES),
    project: cleanProject(value.project),
    notes: (Array.isArray(value.notes) ? value.notes : []).filter(isObject).slice(0, 20)
      .map((note) => ({ name: cleanText(note.name, 60), text: cleanText(note.text, MAX_NOTES) })),
    ...cleanBoard(value),
    scorecards: (Array.isArray(value.scorecards) ? value.scorecards : []).flatMap((card) => {
      const clean = cleanScorecard(card)
      if (!clean) return []
      const { round, from, scores, strengths, workOn } = clean
      return [{ round, from, scores, strengths, workOn, shared: card.shared === true, mine: card.mine === true, aboutMe: card.aboutMe === true }]
    }),
  }
}

function cleanBoard({ board, boardLeftOut }) {
  const elements = (Array.isArray(board) ? board : []).filter((element) => isDrawable(element, element?.id))
  const tooBig = JSON.stringify(elements).length > MAX_BOARD
  return { board: tooBig ? [] : elements, boardLeftOut: tooBig || boardLeftOut === true }
}

// The drawing is the largest part, so it goes first when there is no room for everything.
export function saveSession(session) {
  const problem = writeJson(PREFIX + session.id, session)
  if (problem !== 'full' || !session.board.length) return problem
  return writeJson(PREFIX + session.id, { ...session, board: [], boardLeftOut: true })
}

export function deleteSession(id) {
  removeKey(PREFIX + id)
}

export function loadSessions() {
  const damaged = []
  const sessions = []
  for (const key of keysWithPrefix(PREFIX)) {
    const session = cleanSession(readJson(key).value)
    if (session && key === PREFIX + session.id) sessions.push(session)
    else damaged.push(key.slice(PREFIX.length))
  }
  sessions.sort((a, b) => b.savedAt - a.savedAt)
  return { sessions, damaged }
}

export function exportSessions(sessions) {
  return JSON.stringify({ app: 'mockpad', kind: 'sessions', version: 1, sessions }, null, 2)
}

// Scores other people gave this person, oldest first, per round. Scorecards they
// wrote about someone else say nothing about their own practice.
export function progressByRound(sessions) {
  const rounds = new Map()
  for (const session of [...sessions].reverse()) {
    for (const card of session.scorecards) {
      if (!card.aboutMe || !Object.keys(card.scores).length) continue
      if (!rounds.has(card.round)) rounds.set(card.round, [])
      rounds.get(card.round).push({ sessionId: session.id, scores: card.scores })
    }
  }
  return [...rounds].map(([id, cards]) => {
    const { label, scorecard } = findRound(id)
    const count = new Set(cards.map((card) => card.sessionId)).size
    const skills = scorecard.map((skill) => ({
      id: skill.id,
      label: skill.label,
      scores: cards.flatMap(({ scores }) => scores[skill.id] ?? []),
    })).filter((skill) => skill.scores.length >= MIN_FOR_PROGRESS)
    return { id, label, count, skills: count >= MIN_FOR_PROGRESS ? skills : [] }
  })
}

export function formatDuration(ms) {
  if (!ms) return 'not timed'
  const minutes = Math.round(ms / 60_000)
  return minutes < 1 ? 'under a minute' : `${minutes} min`
}

export const sessionTitle = ({ question, project }) => question?.title ?? project?.title

export function sessionMarkdown(session) {
  const round = findRound(session.round)
  const lines = [
    `# ${sessionTitle(session) ?? `${round.label} practice`}`, '',
    `- Round: ${round.label}`,
    `- Date: ${new Date(session.savedAt).toLocaleString()}`,
    `- Time taken: ${formatDuration(session.timeMs)}`,
    `- Your role: ${session.role}`,
  ]
  for (const card of session.scorecards) {
    const skills = findRound(card.round).scorecard
    lines.push('', `## Scorecard from ${card.mine ? 'you' : card.from}${card.shared ? '' : ' (not shared)'}`, '')
    for (const { id, label } of skills) {
      const score = card.scores[id]
      lines.push(`- ${label}: ${score ? `${score} of 4, ${SCORE_WORDS[score - 1].toLowerCase()}` : 'not scored'}`)
    }
    if (card.strengths) lines.push('', `Strengths: ${card.strengths}`)
    if (card.workOn) lines.push('', `Work on: ${card.workOn}`)
  }
  if (session.requirements) lines.push('', '## Requirements', '', session.requirements)
  if (session.estimates) lines.push('', '## Estimates', '', session.estimates)
  for (const { name, text } of session.notes) lines.push('', `## Notes from ${name === 'You' ? 'you' : name}`, '', text)
  if (session.project) lines.push('', projectMarkdown(session.project))
  if (session.code.trim()) lines.push('', '## Code', '', fenced(session.code, session.language))
  return `${lines.join('\n')}\n`
}
