import { useEffect } from 'react'
import { currentRound, findRound } from '../data/rounds/index.js'
import { useQuestionFile } from './useQuestionFile'
import { asText } from '../utils/sharedValues'
import { useSharedValue } from './useSharedValue'

// `wanted` is the round in the link that opened the room.
export function useRound({ sharedMap, synced, interviewType, wanted }) {
  const startedAs = asText(useSharedValue(sharedMap, 'round'))
  const questionId = asText(useSharedValue(sharedMap, 'questionId'))
  const { data: question } = useQuestionFile(questionId ? `prompt/${questionId}` : null)

  // Only a room that is still new takes its round and timer length from the link.
  useEffect(() => {
    const round = findRound(wanted)
    if (!synced || !sharedMap || !round || sharedMap.has('round')) return
    if ((sharedMap.get('interviewType') ?? round.roomType) !== round.roomType) return
    sharedMap.doc.transact(() => {
      sharedMap.set('round', round.id)
      if (!sharedMap.has('interviewType')) sharedMap.set('interviewType', round.roomType)
      if (!sharedMap.has('timerDuration')) sharedMap.set('timerDuration', round.minutes * 60_000)
    })
  }, [synced, sharedMap, wanted])

  const round = currentRound({ questionType: question?.type, startedAs, interviewType })
  return {
    round,
    question,
    // The AI rule is only stated when someone chose this round.
    chosen: startedAs === round.id,
  }
}
