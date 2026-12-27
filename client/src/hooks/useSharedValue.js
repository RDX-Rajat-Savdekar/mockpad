import { useCallback, useSyncExternalStore } from 'react'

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

// Anyone in the room can write this value, so anything but a list counts as none.
export function useRevealedFollowUps(sharedMap) {
  const value = useSharedValue(sharedMap, 'questionFollowUps')
  return Array.isArray(value) ? value : NONE
}
