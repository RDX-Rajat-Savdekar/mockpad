import { useLayoutEffect, useRef } from 'react'
import { HABITS, LEVELS, roundGuide } from '../data/roundGuides'
import '../styles/dialog.css'

const List = ({ items }) => <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>

function Guide({ guide }) {
  const { purpose, judged, steps, minutes, strong, weak, avoid, say, levels, ai } = guide
  const timed = steps.some(([, , by]) => by)
  return (
    <div className="guide" tabIndex={0} role="region" aria-label="Guide">
      <p className="guide-purpose">{purpose}</p>
      <section>
        <h3>How it goes</h3>
        <ol>
          {steps.map(([name, cue, by]) => (
            <li key={name}>
              <b>{name}</b>
              {by && <small>by minute {by}</small>}
              <p>{cue}</p>
            </li>
          ))}
        </ol>
        {timed && <p className="guide-quiet">Minutes are a rule of thumb for a {minutes}-minute round, not a company’s timetable.</p>}
      </section>
      <div className="guide-pair">
        <section data-tone="good"><h3>Strong</h3><p>{strong}</p></section>
        <section data-tone="gap"><h3>Weak</h3><p>{weak}</p></section>
      </div>
      <div className="guide-pair">
        <section><h3>What they look for</h3><List items={judged} /></section>
        <section><h3>What goes wrong</h3><List items={avoid} /></section>
      </div>
      <section>
        <h3>Things you can say</h3>
        <dl>{say.map(([when, words]) => <div key={when}><dt>{when}</dt><dd>“{words}”</dd></div>)}</dl>
      </section>
      <section>
        <h3>What is expected at your level</h3>
        <dl>{levels.map((level, i) => <div key={level}><dt>{LEVELS[i]}</dt><dd>{level}</dd></div>)}</dl>
      </section>
      <section><h3>Using AI</h3><p>{ai}</p></section>
      <p className="guide-quiet">MockPad’s own practice advice. Every company and interviewer differs, so your recruiter’s word comes first.</p>
    </div>
  )
}

// What a round is for, on one screen. `id` is a guide id, see data/roundGuides.js.
export default function GuideDialog({ id, onClose }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close() // while it is still on the page, which gives the focus back
  }, [])
  const guide = roundGuide(id)

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby="guide-title"
      onClick={(e) => { if (e.target === ref.current) onClose() }}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <header><h2 id="guide-title">{guide ? `${guide.label}: what to expect` : 'Six habits for every round'}</h2></header>
      {guide ? <Guide guide={guide} /> : <List items={HABITS} />}
      <footer>
        <p />
        <button autoFocus type="button" onClick={onClose} className="button button-main">Got it</button>
      </footer>
    </dialog>
  )
}
