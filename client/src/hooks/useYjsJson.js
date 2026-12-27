import { useMemo, useSyncExternalStore } from 'react'

const toJson = (type) => type.toJSON()

function store(type, read) {
  let value = read(type)
  return {
    get: () => value,
    subscribe(onChange) {
      const update = () => {
        value = read(type)
        onChange()
      }
      update() // it may have changed since the first render
      type.observeDeep(update)
      return () => type.unobserveDeep(update)
    },
  }
}

// The type's contents, updated on every change inside it. `read` must be a constant function.
export function useYjsJson(type, read = toJson) {
  const { subscribe, get } = useMemo(() => store(type, read), [type, read])
  return useSyncExternalStore(subscribe, get)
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
  const { subscribe, get } = useMemo(() => clientStore(awareness), [awareness])
  const clients = useSyncExternalStore(subscribe, get)
  return (client) => Number.isInteger(client) && clients.split(',').includes(`${client}`)
}
