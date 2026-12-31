import { useEffect, useRef } from 'react'

const STATES = {
  connecting: 'Connecting…',
  listening: 'Listening',
  hearing: 'Hearing you',
  thinking: 'Thinking…',
  speaking: 'Speaking',
  reconnecting: 'Reconnecting. Nothing is lost.',
  offline: 'You are offline. Trying to come back…',
  lost: 'Not connected',
}

function Ear() {
  return (
    <svg className="iv-ear" viewBox="0 0 34 34" width="30" height="30" aria-hidden="true">
      <g className="iv-ear-lobe">
        <path d="M7 14a8.5 8.5 0 0 1 17 0c0 5.4-4.6 6.3-5.6 10.200-.7 2.900-2.300 5.300-5.300 5.300-2.600 0-4.600-1.900-4.600-4.400" />
        <path d="M11.500 14.200a4.200 4.200 0 0 1 8.300-.5c.3 3-2.600 3.400-3.300 5.700-.5 1.500-1.700 2.100-2.900 1.500" />
      </g>
      <path className="iv-ear-wave" d="M27 10.500a6 6 0 0 1 0 7" />
      <path className="iv-ear-wave" d="M30.500 8a11 11 0 0 1 0 12" />
    </svg>
  )
}

// The assistant's picture: dots and a jump while it thinks, an ear while it listens.
// `--level` and `--hear` come from the page, straight from the sound.
export default function Assistant({ state, muted }) {
  const listening = ['listening', 'hearing'].includes(state)
  return (
    <div className="iv-assistant" data-state={state}>
      <span className="iv-face">
        <img src="/assistant-avatar.jpg" alt="" />
        {state === 'thinking' && <span className="iv-dots" aria-hidden="true"><i /><i /><i /></span>}
        {listening && !muted && <Ear />}
      </span>
      <span role="status">{muted && listening ? 'You are muted' : STATES[state]}</span>
    </div>
  )
}

const EDGE = 16
const CLEAR = 14 // space it keeps from buttons and the pointer
const EVERY_MS = 4000
const KEEP_OFF = 'button, select, summary, textarea, h1, h2, h3, p, .iv-comments, .iv-note, .iv-card, .iv-turn, .App-toolbar, .view-line span'

// The same picture, wandering over the page. Only for those who switch it on.
export function HoppingBubble({ state }) {
  const ref = useRef(null)
  const stateRef = useRef(state)
  useEffect(() => { stateRef.current = state }, [state])

  useEffect(() => {
    const node = ref.current
    const calm = matchMedia('(prefers-reduced-motion: reduce)')
    let x = EDGE
    let y = innerHeight - 160
    let typedAt = 0
    let nextAt = Date.now() + 1500
    let movingUntil = 0
    const pointer = { x: -999, y: -999 }
    const place = () => { node.style.translate = `${x}px ${y}px` }
    const inside = () => {
      x = Math.min(innerWidth - node.offsetWidth - EDGE, x)
      y = Math.min(innerHeight - node.offsetWidth - EDGE, y)
      place()
    }
    const onMove = (e) => { pointer.x = e.clientX; pointer.y = e.clientY }
    const onKey = () => { typedAt = Date.now() }

    // What it must not cover: things to press or read, and the pointer.
    const taken = () => [
      ...Array.from(node.parentNode.querySelectorAll(KEEP_OFF), (thing) => thing.getBoundingClientRect()).filter((r) => r.width),
      { left: pointer.x - 30, right: pointer.x + 30, top: pointer.y - 30, bottom: pointer.y + 30 },
    ]
    const free = (all, px, py, by) => all.every((r) => px + node.offsetWidth + by < r.left || px - by > r.right || py + node.offsetWidth + by < r.top || py - by > r.bottom)

    function hop(all) {
      const side = node.offsetWidth
      for (let i = 0; i < 60; i += 1) {
        const tx = EDGE + Math.random() * (innerWidth - side - EDGE * 2)
        const ty = EDGE + Math.random() * (innerHeight - side - EDGE * 2)
        if (!free(all, tx, ty, CLEAR) || Math.hypot(tx - x, ty - y) < 120) continue
        const [fx, fy] = [x, y]
        const high = Math.min(170, 60 + Math.abs(tx - fx) * 0.25)
        const duration = 650 + high * 2
        movingUntil = Date.now() + duration + 300
        x = tx
        y = ty
        place()
        node.animate(Array.from({ length: 13 }, (_, n) => {
          const t = n / 12
          return { translate: `${fx + (tx - fx) * t}px ${Math.max(4, fy + (ty - fy) * t - high * 4 * t * (1 - t))}px`, scale: n % 12 === 0 ? '1.15 .8' : '1' }
        }), { duration })
        return
      }
    }
    const timer = setInterval(() => {
      if (calm.matches || stateRef.current === 'thinking' || Date.now() < movingUntil) return
      const all = taken()
      const covering = !free(all, x, y, 0)
      if (!covering && (Date.now() < nextAt || Date.now() - typedAt < 3000)) return
      nextAt = Date.now() + EVERY_MS * (0.6 + Math.random() * 0.8)
      hop(all)
    }, 250)

    inside()
    addEventListener('pointermove', onMove)
    addEventListener('keydown', onKey, true)
    addEventListener('resize', inside)
    return () => {
      clearInterval(timer)
      removeEventListener('pointermove', onMove)
      removeEventListener('keydown', onKey, true)
      removeEventListener('resize', inside)
    }
  }, [])

  return <img ref={ref} className="iv-hopper" src="/assistant-avatar.jpg" alt="" />
}
