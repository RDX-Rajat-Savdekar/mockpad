import { findRound } from '../data/rounds/index.js'
import { SCORE_WORDS } from '../data/rounds/scorecards.js'
import { keysWithPrefix, readJson, removeKey, writeJson } from './browserStore.js'
import { cleanText, isObject } from './clean.js'
import { cleanProject, fenced, projectMarkdown } from './projectRecord.js'
import { asText } from './sharedValues.js'
import { cleanScorecard, getDraft, hasContent, sameScorecard, sharedScorecards } from './scorecard.js'

// One storage entry per person and room, so saving twice updates it and one damaged entry
// cannot take the others with it.
const PREFIX = 'mockpad-session-'
const MAX_CODE = 200_000
const MAX_NOTES = 20_000
// Fewer than this and a trend would be guesswork.
export const MIN_FOR_PROGRESS = 3

export function elapsedMs(sharedMap) {
  const number = (key) => (Number.isFinite(sharedMap.get(key)) ? sharedMap.get(key) : 0)
  const startedAt = number('timerStartedAt')
  const running = sharedMap.get('timerRunning') === true && startedAt
  const elapsed = Math.max(0, number('timerElapsed'))
  return elapsed + (running ? Math.max(0, Date.now() - startedAt) : 0)
}

// Reads the room as it is now. Null when there is nothing worth keeping. `project` is the
// record of an AI coding round, if there was one.
export function buildSession({ doc, roomId, userId, role, round, question, project = null }) {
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
    id: `${roomId}.${userId.slice(0, 8)}`,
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
    scorecards,
  }
  const empty = !question && !project && !scorecards.length && !session.code.trim() && !session.requirements.trim() && !session.estimates.trim()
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
    scorecards: (Array.isArray(value.scorecards) ? value.scorecards : []).flatMap((card) => {
      const clean = cleanScorecard(card)
      if (!clean) return []
      const { round, from, scores, strengths, workOn } = clean
      return [{ round, from, scores, strengths, workOn, shared: card.shared === true, mine: card.mine === true, aboutMe: card.aboutMe === true }]
    }),
  }
}

export function saveSession(session) {
  return writeJson(PREFIX + session.id, session)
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
  if (session.project) lines.push('', projectMarkdown(session.project))
  if (session.code.trim()) lines.push('', '## Code', '', fenced(session.code, session.language))
  return `${lines.join('\n')}\n`
}
