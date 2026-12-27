import { GUIDES, QUESTION_TYPES, ROOM_TYPE_GUIDES } from '../interviewGuides.js'
import { ROUND_LIST } from './list.js'
import SCORECARDS from './scorecards.js'

// Rooms of type `general` have no round of their own. This gives them a scorecard.
const TECHNICAL = {
  id: 'technical', label: 'Technical question', minutes: 20, roomType: 'general', questionType: '',
  guide: 'discussion', firstTab: 'code', tools: ['code'], ai: false,
}

const complete = (round) => ({ ...round, phases: GUIDES[round.guide].phases, scorecard: SCORECARDS[round.id] })

export const ROUNDS = ROUND_LIST.map(complete)
const ALL = [...ROUNDS, complete(TECHNICAL)]

// The id can come from a link, the shared document or a saved file.
export function findRound(id) {
  return ALL.find((round) => round.id === id)
}

// The question decides first, as it did before rounds. A round started from the
// homepage counts until someone changes the interview type.
export function guideFor({ questionType, startedAs, interviewType }) {
  const started = findRound(startedAs)
  return QUESTION_TYPES[questionType]?.guide
    ?? (started?.roomType === interviewType ? started.guide : undefined)
    ?? (Object.hasOwn(ROOM_TYPE_GUIDES, interviewType) ? ROOM_TYPE_GUIDES[interviewType] : 'discussion')
}

export function currentRound(room) {
  const guide = guideFor(room)
  return ALL.find((round) => round.guide === guide)
}
