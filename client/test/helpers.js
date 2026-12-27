// A stand-in for the browser's localStorage. `limit` is in characters.
export function fakeStorage({ limit = Infinity, blocked = false } = {}) {
  const items = new Map()
  const guard = (fn) => (...args) => {
    if (blocked) throw Object.assign(new Error('denied'), { name: 'SecurityError' })
    return fn(...args)
  }
  const storage = {
    getItem: guard((key) => items.get(key) ?? null),
    removeItem: guard((key) => { items.delete(key) }),
    key: guard((i) => [...items.keys()][i] ?? null),
    setItem: guard((key, value) => {
      const others = [...items].reduce((n, [k, v]) => n + (k === key ? 0 : k.length + v.length), 0)
      if (others + key.length + String(value).length > limit) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' })
      items.set(key, String(value))
    }),
  }
  Object.defineProperty(storage, 'length', { get: guard(() => items.size) })
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
  return items
}
