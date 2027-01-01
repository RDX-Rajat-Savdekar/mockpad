import { useEffect, useLayoutEffect, useRef, useState } from 'react'

// Each step lights up the real button with that data-click.
const STEPS = [
  ['pause_and_ask', 'Stuck? Pause and ask', 'The interview stops and a friendly helper explains. Carry on when you are ready.'],
  ['hint', 'Need a nudge?', 'Hint points you in the right direction without giving the answer.'],
  ['draw_this', 'See it as a picture', 'Draw this turns what you are talking about into a diagram.'],
  ['view', 'Too much on screen?', 'Show or hide the transcript, the board and the interviewer’s notes.'],
  ['end_interview', 'Finish here', 'You get a written review that you can save as a PDF.'],
]
const ROOM = 6 // around the button

/** A quick walk past the buttons. Nothing that is clicked during it really happens. */
export default function Tour({ again, onDone }) {
  const dialog = useRef(null)
  const next = useRef(null)
  const [at, setAt] = useState(0)
  const [box, setBox] = useState(null)
  const [name, title, about] = STEPS[at]
  const last = at === STEPS.length - 1

  useEffect(() => { dialog.current.showModal() }, [])
  useEffect(() => { next.current.focus() }, [at])

  useLayoutEffect(() => {
    const button = document.querySelector(`.iv-room [data-click="${name}"]`)
    const measure = () => {
      button?.scrollIntoView({ block: 'nearest' }) // does nothing while it is in view
      const { left, top, width, height } = button?.getBoundingClientRect() ?? { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 }
      setBox({ left: left - ROOM, top: top - ROOM, width: width + 2 * ROOM, height: height + 2 * ROOM })
    }
    measure()
    const timer = setInterval(measure, 250) // the editor and the board are still settling
    addEventListener('resize', measure)
    return () => {
      clearInterval(timer)
      removeEventListener('resize', measure)
    }
  }, [name])

  const goOn = () => (last ? onDone() : setAt(at + 1))
  const below = box && box.top < innerHeight / 2
  const side = box && { '--x': `${box.left + box.width / 2}px`, ...(below ? { top: box.top + box.height + 14 } : { bottom: innerHeight - box.top + 14 }) }

  return (
    <dialog
      ref={dialog}
      className="iv-tour"
      aria-labelledby="iv-tour-title"
      onKeyDown={(e) => { if (e.key === 'Escape') onDone() }}
      onCancel={(e) => {
        e.preventDefault()
        onDone()
      }}
    >
      {box && <button type="button" className="iv-tour-light" style={box} tabIndex={-1} aria-label={`${title}: go on`} onClick={goOn} />}
      <div className="iv-tour-card" style={side}>
        <h2 id="iv-tour-title">{title}</h2>
        <p aria-live="polite">{about}</p>
        <p className="iv-tour-hint">{last ? `That is all.${again ? '' : ' Your interviewer is waiting.'}` : 'Click the lit button to go on.'}</p>
        <footer>
          <span>{at + 1} of {STEPS.length}</span>
          {!last && <button type="button" data-click="tour_skip" onClick={onDone}>Skip</button>}
          <button ref={next} type="button" className="iv-main" data-click={last ? 'tour_done' : undefined} onClick={goOn}>{last ? (again ? 'Done' : 'Start the interview') : 'Next'}</button>
        </footer>
      </div>
    </dialog>
  )
}
