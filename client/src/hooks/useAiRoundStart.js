import { useCallback, useSyncExternalStore } from 'react'

const none = () => () => {}

// When this room's AI coding round started, or null if there is none. It is kept apart
// from the round itself so the room can ask without loading the workspace.
export function useAiRoundStart(doc) {
  const subscribe = useCallback((onChange) => {
    if (!doc) return none()
    const round = doc.getMap('aiRound')
    round.observe(onChange)
    return () => round.unobserve(onChange)
  }, [doc])
  return useSyncExternalStore(subscribe, () => {
    const startedAt = doc?.getMap('aiRound').get('current')?.startedAt
    return Number.isFinite(startedAt) ? startedAt : null // anyone in the room can write this
  })
}
