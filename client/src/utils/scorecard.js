import { findRound } from '../data/rounds/index.js'
import { keysWithPrefix, readJson, removeKey, writeJson } from './browserStore.js'
import { cleanText, isObject } from './clean.js'

// New shared key, one per interviewer, written only when they choose to share.
export const SHARED_PREFIX = 'scorecard-'
const DRAFT_PREFIX = 'mockpad-scorecard-'
const DRAFT_DAYS = 7
export const MAX_COMMENT = 2000

export const EMPTY = Object.freeze({ scores: Object.freeze({}), strengths: '', workOn: '' })

// Returns a scorecard with only known skills and scores of 1 to 4, or null.
export function cleanScorecard(value) {
  const round = isObject(value) && findRound(value.round)
  if (!round) return null
  const scores = {}
  for (const { id } of round.scorecard) {
    const score = isObject(value.scores) && Object.hasOwn(value.scores, id) ? value.scores[id] : null
    if ([1, 2, 3, 4].includes(score)) scores[id] = score
  }
  return {
    round: round.id,
    from: cleanText(value.from, 40) || 'Interviewer',
    about: Array.isArray(value.about) ? value.about.filter((id) => typeof id === 'string').slice(0, 8) : [],
    scores,
    strengths: cleanText(value.strengths, MAX_COMMENT),
    workOn: cleanText(value.workOn, MAX_COMMENT),
  }
}

export function hasContent({ scores, strengths, workOn }) {
  return Object.keys(scores).length > 0 || Boolean(strengths.trim() || workOn.trim())
}

export function sameScorecard(a, b) {
  const ids = new Set([...Object.keys(a.scores), ...Object.keys(b.scores)])
  return a.strengths === b.strengths && a.workOn === b.workOn && [...ids].every((id) => a.scores[id] === b.scores[id])
}

export function sharedScorecards(sharedMap) {
  const found = []
  sharedMap.forEach((value, key) => {
    if (!key.startsWith(SHARED_PREFIX)) return
    const card = cleanScorecard(value)
    if (card) found.push({ ...card, userId: key.slice(SHARED_PREFIX.length) })
  })
  return found
}

// Drafts stay in this browser, one per room and round, so a refresh keeps them. The
// copy in memory is what the page uses, so a full or blocked storage loses nothing
// while the room is open.
const drafts = new Map()
const listeners = new Set()
const draftKey = (roomId, roundId) => `${DRAFT_PREFIX}${roomId}:${roundId}`

export function subscribeDrafts(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getDraft(roomId, roundId) {
  const key = draftKey(roomId, roundId)
  if (!drafts.has(key)) {
    const saved = readJson(key).value
    const { scores, strengths, workOn } = cleanScorecard({ ...saved, round: roundId }) ?? EMPTY
    drafts.set(key, { scores, strengths, workOn, problem: null })
  }
  return drafts.get(key)
}

export function setDraft(roomId, roundId, change) {
  const key = draftKey(roomId, roundId)
  const { scores, strengths, workOn } = { ...getDraft(roomId, roundId), ...change }
  const problem = writeJson(key, { scores, strengths, workOn, at: Date.now() })
  drafts.set(key, { scores, strengths, workOn, problem })
  listeners.forEach((listener) => listener())
}

// Drafts of one room, or drafts nobody has touched for a week.
export function clearDrafts(roomId) {
  for (const key of keysWithPrefix(DRAFT_PREFIX)) {
    const at = readJson(key).value?.at ?? 0
    const old = Date.now() - at > DRAFT_DAYS * 86_400_000
    if (!old && !(roomId && key.startsWith(`${DRAFT_PREFIX}${roomId}:`))) continue
    drafts.delete(key)
    removeKey(key)
  }
}
