// Each Excalidraw element is its own entry in a shared Y.Map, keyed by element id.
// Deleted elements stay as entries with isDeleted set, so a deletion wins or loses
// against other edits by version like any other change.

// Excalidraw's conflict rule: higher version wins, then lower versionNonce.
function isNewer(a, b) {
  if (!b) return true
  if (a.version !== b.version) return a.version > b.version
  return a.versionNonce < b.versionNonce
}

// Excalidraw mutates elements in place, so entries are always copied in and out.
// Freedraw pressures cross the wire as a plain array, but must be a Float32Array
// in the scene or the stroke collapses to a dot.
function toStored(el) {
  const stored = structuredClone(el)
  if (el.pressures) stored.pressures = Array.from(el.pressures)
  return stored
}

function fromStored(stored) {
  const el = structuredClone(stored)
  if (el.pressures) el.pressures = Float32Array.from(el.pressures)
  return el
}

const LINES = new Set(['line', 'arrow', 'freedraw'])
const SHAPES = new Set(['rectangle', 'diamond', 'ellipse', 'text', 'image', 'frame', 'magicframe', 'embeddable', 'iframe', ...LINES])
const isPoint = (p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])

// Anyone in the room can write an entry, and one that Excalidraw cannot draw would
// break the board for everybody.
export function isDrawable(el, id) {
  return Boolean(el) && el.id === id && SHAPES.has(el.type)
    && [el.x, el.y, el.width, el.height, el.angle, el.version, el.versionNonce].every(Number.isFinite)
    && Array.isArray(el.groupIds) && (el.boundElements == null || Array.isArray(el.boundElements))
    && (!LINES.has(el.type) || (Array.isArray(el.points) && el.points.length > 0 && el.points.every(isPoint)))
    && (el.type !== 'text' || typeof el.text === 'string')
    && (el.name == null || typeof el.name === 'string') // frames
}

function byStackingOrder(a, b) {
  if (a.index === b.index) return a.id < b.id ? -1 : 1
  return a.index < b.index ? -1 : 1
}

// Yjs settles concurrent writes to one entry by client id, not by version, so the
// entry can end up older than the scene. Comparing against the entry itself, rather
// than remembering what was sent, writes the newer element back.
export function writeElements(elementMap, elements) {
  elementMap.doc.transact(() => {
    for (const el of elements) {
      if (isNewer(el, elementMap.get(el.id))) elementMap.set(el.id, toStored(el))
    }
  })
}

// Returns the scene with newer shared elements merged in, or null if there are none.
// Elements in the middle of a stroke or text edit are left alone; they are picked up
// by the next merge after the edit ends.
export function mergeElements(elementMap, elements, appState) {
  const { newElement, multiElement, editingTextElement, resizingElement } = appState
  const editing = new Set([newElement, multiElement, editingTextElement, resizingElement].map(el => el?.id))
  const merged = new Map(elements.map(el => [el.id, el]))
  let changed = false
  elementMap.forEach((stored, id) => {
    if (!isDrawable(stored, id)) return
    const local = merged.get(id)
    if (local && editing.has(id)) return
    if (!isNewer(stored, local)) return
    merged.set(id, fromStored(stored))
    changed = true
  })
  return changed ? [...merged.values()].sort(byStackingOrder) : null
}

// Runs at once, then at most every `wait` ms with the latest arguments.
export function throttle(fn, wait) {
  let timer = null
  let pending = null

  function run(args) {
    timer = setTimeout(() => {
      timer = null
      if (pending) run(pending)
    }, wait)
    pending = null
    fn(...args)
  }

  function throttled(...args) {
    if (timer) pending = args
    else run(args)
  }

  throttled.flush = () => {
    clearTimeout(timer)
    timer = null
    if (!pending) return
    const args = pending
    pending = null
    fn(...args)
  }

  return throttled
}
