import { useCallback, useSyncExternalStore } from 'react'

// Whether a shared text or map has anything in it. `type` is null until the room connects.
export function useInUse(type, hasSomething) {
  const subscribe = useCallback((onChange) => {
    if (!type) return () => {}
    type.observe(onChange)
    return () => type.unobserve(onChange)
  }, [type])
  return useSyncExternalStore(subscribe, () => Boolean(type) && hasSomething(type))
}
