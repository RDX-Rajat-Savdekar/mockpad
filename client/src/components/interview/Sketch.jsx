import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Excalidraw, exportToBlob } from '@excalidraw/excalidraw'
import '@excalidraw/excalidraw/index.css'

const SHAPES = new Set(['rectangle', 'ellipse', 'diamond'])
const letter = (i) => (i < 26 ? '' : String.fromCharCode(64 + Math.floor(i / 26))) + String.fromCharCode(65 + (i % 26))

// Reads a drawing as boxes and arrows. `names` keeps the letter the AI knows each box by.
function read(elements, names) {
  const live = elements.filter((e) => !e.isDeleted)
  const textIn = (id) => live.find((e) => e.type === 'text' && e.containerId === id)?.text ?? ''
  // Loose text on top of a box counts as its label.
  const textOver = (b) => live.filter((e) => e.type === 'text' && !e.containerId && e.x + e.width / 2 > b.x && e.x + e.width / 2 < b.x + b.width && e.y + e.height / 2 > b.y && e.y + e.height / 2 < b.y + b.height).map((e) => e.text).join(' ')
  const boxes = live.filter((e) => SHAPES.has(e.type))
  boxes.forEach((b) => names.has(b.id) || names.set(b.id, letter(names.size)))
  // An arrow that was not attached still means the boxes its ends are next to.
  const near = (x, y) => boxes.map((b) => ({ b, d: Math.hypot(Math.max(b.x - x, 0, x - b.x - b.width), Math.max(b.y - y, 0, y - b.y - b.height)) })).sort((p, q) => p.d - q.d).find((p) => p.d < 40)?.b.id
  const arrows = live.filter((e) => e.type === 'arrow' && e.points?.length > 1).map((e) => {
    const end = e.points.at(-1)
    return { from: names.get(e.startBinding?.elementId) ?? names.get(near(e.x, e.y)), to: names.get(e.endBinding?.elementId) ?? names.get(near(e.x + end[0], e.y + end[1])), label: textIn(e.id) }
  }).filter((a) => a.from && a.to && a.from !== a.to)
  return { boxes: boxes.map((b) => ({ id: names.get(b.id), label: (textIn(b.id) || textOver(b)).replace(/\s+/g, ' ').slice(0, 80) })), arrows }
}

const toDataUrl = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result)
  reader.onerror = reject
  reader.readAsDataURL(blob)
})

// Where the drawing is on screen. Kept outside React's state: drawing the marks must not draw
// Excalidraw again, which would report a change, and so on without end.
function createView() {
  let view = null
  const listeners = new Set()
  return {
    get: () => view,
    set(next) {
      view = next
      listeners.forEach((listener) => listener())
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

function Marks({ view, marks, onDismiss }) {
  const now = useSyncExternalStore(view.subscribe, view.get)
  if (!now) return null
  const { boxes, scrollX, scrollY, zoom } = now
  return marks.filter((m) => boxes.has(m.box)).map((m) => {
    const e = boxes.get(m.box)
    return (
      <div key={m.text} className="iv-sketch-mark" style={{ left: (e.x + scrollX) * zoom - 8, top: (e.y + scrollY) * zoom - 8, width: e.width * zoom + 16, height: e.height * zoom + 16 }}>
        <p>{m.text}<button type="button" aria-label="Remove this comment" onClick={() => onDismiss(m.text)}>×</button></p>
      </div>
    )
  })
}

const INITIAL = { appState: { currentItemRoughness: 0, currentItemFontFamily: 2 } }
const UI_OPTIONS = { canvasActions: { loadScene: false, export: false, saveAsImage: false, toggleTheme: false }, tools: { image: false } }

function Canvas({ view, onChange, onPicture }) {
  const apiRef = useRef(null)
  const namesRef = useRef(null)
  const lastRef = useRef('')

  useEffect(() => {
    onPicture(async () => {
      const elements = apiRef.current?.getSceneElements() ?? []
      if (!elements.length) return null
      return toDataUrl(await exportToBlob({
        elements,
        files: null,
        appState: { exportBackground: true, viewBackgroundColor: '#ffffff', exportWithDarkMode: false },
        mimeType: 'image/png',
        exportPadding: 16,
        getDimensions: (w, h) => ({ width: w * 2, height: h * 2, scale: 2 }),
      }))
    })
    return () => onPicture(null)
  }, [onPicture])

  const handleChange = useCallback((elements, { scrollX, scrollY, zoom }) => {
    namesRef.current ??= new Map()
    const names = namesRef.current
    const drawing = read(elements, names)
    view.set({ scrollX, scrollY, zoom: zoom.value, boxes: new Map(elements.filter((e) => !e.isDeleted && names.has(e.id)).map((e) => [names.get(e.id), e])) })
    const text = JSON.stringify(drawing)
    if (text === lastRef.current) return
    lastRef.current = text
    onChange(drawing)
  }, [view, onChange])

  return (
    <Excalidraw
      theme="dark"
      excalidrawAPI={(api) => { apiRef.current = api }}
      initialData={INITIAL}
      UIOptions={UI_OPTIONS}
      onChange={handleChange}
    />
  )
}

// MockPad's drawing board, with the AI's marks laid over it. The drawing itself is never changed.
export default function Sketch({ marks, onChange, onPicture, onDismiss }) {
  const [view] = useState(createView)
  return (
    <div className="iv-sketch">
      <Canvas view={view} onChange={onChange} onPicture={onPicture} />
      <Marks view={view} marks={marks} onDismiss={onDismiss} />
    </div>
  )
}
