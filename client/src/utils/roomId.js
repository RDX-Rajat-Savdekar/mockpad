import { readText, removeKey, writeText } from './browserStore.js'

const ADJECTIVES = ['Swift', 'Clever', 'Calm', 'Bold', 'Bright', 'Sharp', 'Quiet', 'Brave', 'Quick', 'Wise']
const NOUNS = ['Panda', 'Falcon', 'Otter', 'Lynx', 'Raven', 'Wolf', 'Fox', 'Bear', 'Hawk', 'Crane']

export function generateRoomId() {
  return crypto.randomUUID()
}

export function getUserId() {
  let id = sessionStorage.getItem('mockpad-user-id')
  if (!id) {
    id = crypto.randomUUID()
    sessionStorage.setItem('mockpad-user-id', id)
  }
  return id
}

export function getUsername() {
  let name = sessionStorage.getItem('mockpad-username')
  if (!name) {
    // Auto-generate a Google Docs-style name for the session
    const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)]
    const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)]
    name = `${adj} ${noun}`
    sessionStorage.setItem('mockpad-username', name)
  }
  return name
}

// The name somebody typed is remembered for their next room.
const NAME_KEY = 'mockpad-name'
export const savedName = () => readText(NAME_KEY) ?? ''

// True once a name was typed, or made up, for this tab.
export function hasUsername() {
  try { return Boolean(sessionStorage.getItem('mockpad-username')) } catch { return true }
}

// An empty name keeps, or makes up, one.
export function setUsername(name) {
  const typed = name.trim()
  if (typed) writeText(NAME_KEY, typed)
  sessionStorage.setItem('mockpad-username', typed || getUsername())
}

// Deterministic hex color from userId — stable across renders
export function getUserColor() {
  const id = getUserId()
  let hash = 0
  for (let i = 0; i < id.length; i++) {
    hash = id.charCodeAt(i) + ((hash << 5) - hash)
  }
  const hue = Math.abs(hash) % 360
  // Return hex — Monaco CSS needs a concrete color value
  return hslToHex(hue, 70, 60)
}

function hslToHex(h, s, l) {
  s /= 100; l /= 100
  const a = s * Math.min(l, 1 - l)
  const f = (n) => {
    const k = (n + h / 30) % 12
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1)
    return Math.round(255 * color).toString(16).padStart(2, '0')
  }
  return `#${f(0)}${f(8)}${f(4)}`
}

// Where someone's own notes for one room are kept, in their browser only.
export const notesKey = (roomId, userId) => `mockpad-notes-${roomId}-${userId}`

export function readNotes(roomId, userId) {
  const notes = readText(notesKey(roomId, userId))
  if (notes !== null) return notes
  // Notes used to be kept for the whole tab. They belong to the room it had open.
  const oldKey = `mockpad-notes-${userId}`
  const old = readText(oldKey)
  if (old && !writeText(notesKey(roomId, userId), old)) removeKey(oldKey)
  return old ?? ''
}
