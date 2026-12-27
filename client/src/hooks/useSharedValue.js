import { useCallback, useMemo, useSyncExternalStore } from 'react'

const NONE = []
const nothing = () => {}

// `sharedMap` is null until the room connects.
export function useSharedValue(sharedMap, key) {
  const subscribe = useCallback((onChange) => {
    if (!sharedMap) return nothing
    sharedMap.observe(onChange)
    return () => sharedMap.unobserve(onChange)
  }, [sharedMap])
  return useSyncExternalStore(subscribe, () => sharedMap?.get(key))
}

// Anyone in the room can write this value, so only positions in a list count.
export function useRevealedFollowUps(sharedMap) {
  const value = useSharedValue(sharedMap, 'questionFollowUps')
  return useMemo(() => (
    Array.isArray(value) ? [...new Set(value)].filter((i) => Number.isInteger(i) && i >= 0) : NONE
  ), [value])
}
