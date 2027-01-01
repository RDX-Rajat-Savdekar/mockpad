import { useRef, useState } from 'react'
import Card from './Card'
import Comments from './Comments'
import MarkedText from './MarkedText'

// Moved by its top edge, when it floats over the page.
function useDrag(boxRef) {
  return (event) => {
    if (event.target.closest('button')) return
    const box = boxRef.current
    const { left, top, width } = box.getBoundingClientRect()
    const [sx, sy] = (box.style.translate || '0px 0px').split(' ').map((v) => parseFloat(v) || 0)
    const move = (e) => {
      const x = Math.min(innerWidth - 60, Math.max(60 - width, left + e.clientX - event.clientX))
      const y = Math.min(innerHeight - 50, Math.max(0, top + e.clientY - event.clientY))
      box.style.translate = `${sx + x - left}px ${sy + y - top}px`
    }
    addEventListener('pointermove', move)
    addEventListener('pointerup', () => removeEventListener('pointermove', move), { once: true })
    event.preventDefault()
  }
}

// The shared board: the AI's pictures above, the person's own notes below.
// `place` is where it lies: beside | under | float | chat | help
export default function Board({ place, cards, drawing, notes, comments, call }) {
  const [picked, setPicked] = useState(null) // the id of an earlier card
  const [pickedAt, setPickedAt] = useState(cards.at(-1)?.id)
  const [wish, setWish] = useState('')
  const boxRef = useRef(null)
  const drag = useDrag(boxRef)
  // A new picture is always shown, also to somebody looking at an earlier one.
  if (pickedAt !== cards.at(-1)?.id) {
    setPickedAt(cards.at(-1)?.id)
    setPicked(null)
  }
  const at = picked === null ? cards.length - 1 : cards.findIndex((c) => c.id === picked)
  const shown = cards[at]
  const newest = at === cards.length - 1
  const inline = place === 'chat'
  const quotes = comments.map((c) => c.quote).filter((quote) => notes.includes(quote))

  return (
    <section ref={boxRef} className="iv-board" data-place={place} aria-label="Board">
      <div className="iv-board-head" onPointerDown={place === 'float' ? drag : undefined}>
        <h2>Board</h2>
        <span role="status">{drawing ? 'Drawing…' : ''}</span>
        {!inline && cards.length > 1 && (
          <>
            <button type="button" aria-label="Earlier picture" disabled={at === 0} onClick={() => setPicked(cards[at - 1].id)}>‹</button>
            <span>{at + 1} of {cards.length}</span>
            <button type="button" aria-label="Later picture" disabled={newest} onClick={() => setPicked(cards[at + 1].id)}>›</button>
          </>
        )}
        <button type="button" data-click="draw_this" disabled={drawing} title="Turns what you are talking about into a diagram" onClick={() => call.show()}>Draw this</button>
      </div>
      {!inline && (
        <div className="iv-board-card" tabIndex={0} role="region" aria-label="Picture">
          {shown
            ? <Card key={shown.id} card={shown.card} onExplain={newest ? () => call.press('about') : undefined} />
            : <p className="iv-quiet">Diagrams, examples and marked code appear here as you talk. Press Draw this for a diagram, or ask for something of your own below.</p>}
        </div>
      )}
      <form
        className="iv-wish"
        onSubmit={(e) => {
          e.preventDefault()
          call.show(wish.trim())
          setWish('')
        }}
      >
        <input aria-label="Ask the board to make something" placeholder="Ask for a demo, table, diagram…" maxLength={400} value={wish} onChange={(e) => setWish(e.target.value)} />
        <button disabled={drawing || !wish.trim()}>Make it</button>
      </form>
      <div className="iv-board-notes">
        <label htmlFor={`iv-notes-${place}`}>Your notes. The AI reads them too.</label>
        <MarkedText id={`iv-notes-${place}`} rows={3} value={notes} quotes={quotes} onChange={(text) => call.write('notes', text)} placeholder="An example, a case to check, a rough plan…" />
        <Comments label="Comments on your notes" comments={comments.filter((c) => quotes.includes(c.quote))} onDismiss={call.dismiss} />
      </div>
    </section>
  )
}
