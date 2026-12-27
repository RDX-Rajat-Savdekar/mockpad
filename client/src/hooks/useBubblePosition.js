import { useRef, useState } from 'react'

const KEY = 'mockpad-voice-bubble'
const SIZE = 56
const DRAG_THRESHOLD = 5
const KEY_STEP = 0.08

function load() {
  try {
    const { side, y } = JSON.parse(localStorage.getItem(KEY))
    if (['left', 'right'].includes(side) && y >= 0 && y <= 1) return { side, y }
  } catch { /* nothing saved, or not readable */ }
  return { side: 'right', y: 0.86 }
}

// `y` is a share of the height below the toolbars, and the CSS turns it into pixels,
// so the bubble stays on screen at any window size.
export function useBubblePosition() {
  const [place, setPlace] = useState(load)
  const [drag, setDrag] = useState(null)
  const gesture = useRef(null)

  function moveTo(next) {
    setPlace(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch { /* storage is off: the place lasts until reload */ }
  }

  function onPointerDown(e) {
    if (e.button !== 0) return
    const box = e.currentTarget.getBoundingClientRect()
    gesture.current = {
      x: e.clientX, y: e.clientY,
      grabX: e.clientX - box.left, grabY: e.clientY - box.top,
      rail: e.currentTarget.offsetParent.getBoundingClientRect(),
      moved: false,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function onPointerMove(e) {
    const g = gesture.current
    if (!g || !e.currentTarget.hasPointerCapture(e.pointerId)) return
    g.moved ||= Math.hypot(e.clientX - g.x, e.clientY - g.y) > DRAG_THRESHOLD
    if (g.moved) setDrag({ x: e.clientX - g.grabX - g.rail.left, y: e.clientY - g.grabY - g.rail.top })
  }

  function onPointerUp() {
    if (!drag) return
    const { width, height } = gesture.current.rail
    moveTo({
      side: drag.x + SIZE / 2 < width / 2 ? 'left' : 'right',
      y: Math.min(1, Math.max(0, drag.y / Math.max(1, height - SIZE))),
    })
    setDrag(null)
  }

  // A drag ends with a click on the same element; this tells it from a real one.
  function wasDragged() {
    const { moved } = gesture.current ?? {}
    gesture.current = null
    return Boolean(moved)
  }

  function onKeyDown(e) {
    const next = {
      ArrowUp: { ...place, y: Math.max(0, place.y - KEY_STEP) },
      ArrowDown: { ...place, y: Math.min(1, place.y + KEY_STEP) },
      ArrowLeft: { ...place, side: 'left' },
      ArrowRight: { ...place, side: 'right' },
    }[e.key]
    if (!next) return
    e.preventDefault()
    moveTo(next)
  }

  return {
    place,
    drag,
    wasDragged,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: () => setDrag(null), onKeyDown },
  }
}
