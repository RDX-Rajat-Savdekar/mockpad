import * as Y from 'yjs'

// The room as this tab last had it. A connection can be dead for half a minute before
// anyone notices, and edits made in that time would be gone after a reload. Kept per tab,
// and never longer than the server remembers that a room was ended.
const PREFIX = 'mockpad-backup-'
const KEEP_MS = 12 * 60 * 60 * 1000

export function readBackup(roomId) {
  try {
    const { savedAt, joinedAt, update } = JSON.parse(sessionStorage.getItem(PREFIX + roomId))
    if (!(Date.now() - savedAt < KEEP_MS) || !Number.isFinite(joinedAt)) return null
    return { joinedAt, update: Uint8Array.from(atob(update), (c) => c.charCodeAt(0)) }
  } catch {
    return null
  }
}

export function writeBackup(roomId, doc, joinedAt) {
  try {
    let binary = ''
    for (const byte of Y.encodeStateAsUpdate(doc)) binary += String.fromCharCode(byte)
    sessionStorage.setItem(PREFIX + roomId, JSON.stringify({ savedAt: Date.now(), joinedAt, update: btoa(binary) }))
  } catch {
    clearBackup(roomId) // full or blocked: no backup is better than an old one
  }
}

export function clearBackup(roomId) {
  try { sessionStorage.removeItem(PREFIX + roomId) } catch { /* nothing was stored */ }
}
