import { useEffect, useRef } from 'react'
import { formatClock } from '../../utils/interviewClock'
import Card from './Card'

const NAMES = { you: 'You', interviewer: 'Interviewer', helper: 'Helper' }

export function Note({ note: { heard, missing, stronger } }) {
  return (
    <div className="iv-note">
      <small>Interviewer’s note</small>
      <p>{heard}</p>
      {missing && <p><b>Missing:</b> {missing}</p>}
      {stronger && <p><b>Stronger:</b> {stronger}</p>}
    </div>
  )
}

// The conversation. Notes sit under the answer they are about, pictures under what was said.
export default function Transcript({ turns, notes = [], cards = [], onExplain, empty, timed = true }) {
  const ref = useRef(null)
  const atEndRef = useRef(true)
  // New words are followed, unless the person has scrolled up to read.
  useEffect(() => {
    if (atEndRef.current) ref.current.scrollTop = ref.current.scrollHeight
  })
  const shown = turns.filter((turn) => turn.text)

  return (
    <div
      ref={ref}
      className="iv-turns"
      tabIndex={0}
      role="region"
      aria-label="Transcript"
      onScroll={({ target }) => { atEndRef.current = target.scrollHeight - target.scrollTop - target.clientHeight < 60 }}
    >
      {!shown.length && <p className="iv-quiet">{empty}</p>}
      {shown.map((turn) => (
        <div key={turn.id} className="iv-turn-group">
          <div className="iv-turn" data-who={turn.who} data-live={turn.live || undefined}>
            <small>{NAMES[turn.who]}{timed && `, ${formatClock(turn.at)}`}</small>
            <p>{turn.text}</p>
          </div>
          {notes.filter((note) => note.id === turn.id).map((note) => <Note key={note.id} note={note} />)}
          {cards.filter((c) => c.after === turn.id).map((c) => <Card key={c.id} card={c.card} onExplain={c === cards.at(-1) ? onExplain : undefined} />)}
        </div>
      ))}
    </div>
  )
}
