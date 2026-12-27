import { useCallback, useSyncExternalStore } from 'react'

export function useSharedValue(sharedMap, key) {
  const subscribe = useCallback((onChange) => {
    sharedMap.observe(onChange)
    return () => sharedMap.unobserve(onChange)
  }, [sharedMap])
  return useSyncExternalStore(subscribe, () => sharedMap.get(key))
}
