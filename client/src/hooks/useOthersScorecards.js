import { useEffect, useReducer } from 'react'
import { sharedScorecards, SHARED_PREFIX } from '../utils/scorecard'

// Scorecards other people have shared in this room. `sharedMap` is null until it connects.
export function useOthersScorecards(sharedMap, userId) {
  const [, changed] = useReducer((count) => count + 1, 0)

  useEffect(() => {
    if (!sharedMap) return undefined
    function onChange(event) {
      if ([...event.changes.keys.keys()].some((key) => key.startsWith(SHARED_PREFIX))) changed()
    }
    sharedMap.observe(onChange)
    return () => sharedMap.unobserve(onChange)
  }, [sharedMap])

  return sharedMap ? sharedScorecards(sharedMap).filter((card) => card.userId !== userId) : []
}
