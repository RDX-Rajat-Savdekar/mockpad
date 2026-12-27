import { useEffect, useState } from 'react'
import { sharedScorecards, SHARED_PREFIX } from '../utils/scorecard'

// Scorecards other people have shared in this room.
export function useOthersScorecards(sharedMap, userId) {
  const read = () => sharedScorecards(sharedMap).filter((card) => card.userId !== userId)
  const [cards, setCards] = useState(read)

  useEffect(() => {
    function onChange(event) {
      if (![...event.changes.keys.keys()].some((key) => key.startsWith(SHARED_PREFIX))) return
      setCards(sharedScorecards(sharedMap).filter((card) => card.userId !== userId))
    }
    sharedMap.observe(onChange)
    return () => sharedMap.unobserve(onChange)
  }, [sharedMap, userId])

  return cards
}
