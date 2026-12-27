// localStorage can be full, blocked by the browser, or edited by hand, so nothing
// here throws and every write says whether it worked.
export const STORAGE_PROBLEMS = {
  full: 'This browser’s storage for MockPad is full. Delete old sessions in History, then try again.',
  blocked: 'This browser is blocking storage for MockPad. Allow site data in its settings, then try again.',
}

export function readText(key) {
  try { return localStorage.getItem(key) } catch { return null }
}

// Returns null when saved, or a key of STORAGE_PROBLEMS.
export function writeText(key, text) {
  try {
    localStorage.setItem(key, text)
    return null
  } catch (error) {
    return /quota/i.test(error?.name ?? '') ? 'full' : 'blocked'
  }
}

// { value } when it could be read, { damaged: true } when something else is stored there.
export function readJson(key) {
  const raw = readText(key)
  if (raw === null) return { value: null }
  try {
    return { value: JSON.parse(raw) }
  } catch {
    return { value: null, damaged: true }
  }
}

export const writeJson = (key, value) => writeText(key, JSON.stringify(value))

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
