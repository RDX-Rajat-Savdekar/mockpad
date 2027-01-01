import { useEffect, useRef, useState } from 'react'
import { ROUND_LIST } from '../data/rounds/list'
import '../styles/roundCards.css'

// One suit per kind of round. U+FE0E keeps phones from drawing them as emoji.
const SUITS = { code: '♠\uFE0E', design: '♦\uFE0E', stories: '♥\uFE0E', ai: '♣\uFE0E' }

function suitOf(round) {
  if (round.ai) return SUITS.ai
  if (round.tools.includes('stories')) return SUITS.stories
  return round.tools.includes('whiteboard') ? SUITS.design : SUITS.code
}

// Tilt and glare follow the pointer, so they skip React and go straight to CSS.
function followPointer(e) {
  if (e.pointerType !== 'mouse') return
  const card = e.currentTarget
  const box = card.getBoundingClientRect()
  card.style.setProperty('--x', (e.clientX - box.left) / box.width)
  card.style.setProperty('--y', (e.clientY - box.top) / box.height)
}

function resetPointer(e) {
  e.currentTarget.style.removeProperty('--x')
  e.currentTarget.style.removeProperty('--y')
}

/** A hand of cards, one per round. Picking a card turns it over to show what it opens. */
export default function RoundCards({ onStart }) {
  const [picked, setPicked] = useState(null) // round id
  const listRef = useRef(null)
  const startRef = useRef(null)

  useEffect(() => {
    if (picked) startRef.current.focus({ preventScroll: true })
  }, [picked])

  function putBack() {
    listRef.current.querySelector(`[data-round="${picked}"] .round-face`).focus({ preventScroll: true })
    setPicked(null)
  }

  return (
    <ul
      className="round-cards"
      ref={listRef}
      onKeyDown={(e) => { if (e.key === 'Escape' && picked) putBack() }}
    >
      {ROUND_LIST.map((round, i) => {
        const open = picked === round.id
        const suit = suitOf(round)
        return (
          <li
            key={round.id}
            data-round={round.id}
            data-picked={open || undefined}
            data-red={suit === SUITS.design || suit === SUITS.stories || undefined}
            style={{ '--offset': i - (ROUND_LIST.length - 1) / 2, '--order': i }}
            onPointerMove={followPointer}
            onPointerLeave={resetPointer}
          >
            <div className="round-tilt">
              <div className="round-flip">
                <button className="round-face" data-click="round_card" aria-expanded={open} tabIndex={open ? -1 : 0} onClick={() => setPicked(round.id)}>
                  <span className="round-suit" aria-hidden="true">{suit}</span>
                  <strong>{round.label}</strong>
                  <span className="round-pip" aria-hidden="true">{suit}</span>
                  <span className="round-minutes">{round.minutes} min</span>
                </button>
                <div className="round-back" inert={!open}>
                  <div>
                    <strong>{round.label}</strong>
                    <p>{round.about}.</p>
                    <button ref={open ? startRef : null} className="round-start" data-click="start_round" aria-label={`Start ${round.label}`} onClick={() => onStart(round)}>
                      Start, {round.minutes} min
                    </button>
                    <button className="round-return" onClick={putBack}>Put back</button>
                  </div>
                </div>
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
