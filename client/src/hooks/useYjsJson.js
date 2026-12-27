import { useMemo, useSyncExternalStore } from 'react'

function jsonStore(type) {
  let value = type.toJSON()
  return {
    get: () => value,
    subscribe(onChange) {
      const update = () => {
        value = type.toJSON()
        onChange()
      }
      update() // it may have changed since the first render
      type.observeDeep(update)
      return () => type.unobserveDeep(update)
    },
  }
}

// The type's contents as plain JSON, updated on every change inside it.
export function useYjsJson(type) {
  const store = useMemo(() => jsonStore(type), [type])
  return useSyncExternalStore(store.subscribe, store.get)
}

const clientStore = (awareness) => ({
  get: () => [...awareness.getStates().keys()].sort().join(),
  subscribe(onChange) {
    awareness.on('change', onChange)
    return () => awareness.off('change', onChange)
  },
})

// Tells whether a Yjs client is connected, so that work it started can be given up on.
export function useIsPresent(awareness) {
  const store = useMemo(() => clientStore(awareness), [awareness])
  const clients = useSyncExternalStore(store.subscribe, store.get)
  return (client) => clients.split(',').includes(String(client))
}
