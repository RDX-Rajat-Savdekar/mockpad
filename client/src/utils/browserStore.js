// localStorage can be full, blocked by the browser, or edited by hand, so nothing
// here throws and every write says whether it worked.
export const STORAGE_PROBLEMS = {
  full: 'This browser’s storage for MockPad is full. Delete old sessions in History, then try again.',
  blocked: 'This browser is blocking storage for MockPad. Allow site data in its settings, then try again.',
}

// { value } when it could be read, { damaged: true } when something else is stored there.
export function readJson(key) {
  let raw = null
  try {
    raw = localStorage.getItem(key)
  } catch {
    return { value: null }
  }
  if (raw === null) return { value: null }
  try {
    return { value: JSON.parse(raw) }
  } catch {
    return { value: null, damaged: true }
  }
}

// Returns null when saved, or a key of STORAGE_PROBLEMS.
export function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return null
  } catch (error) {
    return /quota/i.test(error?.name ?? '') ? 'full' : 'blocked'
  }
}

export function removeKey(key) {
  try { localStorage.removeItem(key) } catch { /* nothing was stored */ }
}

export function keysWithPrefix(prefix) {
  try {
    return Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter((key) => key?.startsWith(prefix))
  } catch {
    return []
  }
}
