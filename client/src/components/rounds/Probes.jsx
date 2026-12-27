import { useState } from 'react'
import { GUIDES } from '../../data/interviewGuides'
import PlainText from '../question/PlainText'
import '../../styles/rounds.css'

const PROBES = GUIDES.behavioral.phases.flatMap((phase) => phase.hints)

// The interviewer's half of a behavioral round. Ticks stay on this page.
export default function Probes({ question }) {
  const [asked, setAsked] = useState({})
  return (
    <div className="rd" role="region" aria-label="Probes">
        {question ? (
          <div>
            <h3>{question.title}</h3>
            <p className="rd-text"><PlainText text={question.prompt} /></p>
          </div>
        ) : <p>Choose a question first. The candidate will see it too.</p>}
        <div>
          <p className="rd-muted">Ask these in order after each story. Only you see them.</p>
          <ol className="rd-probes">
            {PROBES.map((probe) => (
              <li key={probe}>
                <label>
                  <input
                    type="checkbox"
                    checked={Boolean(asked[probe])}
                    onChange={(e) => setAsked({ ...asked, [probe]: e.target.checked })}
                  />
                  <span>{probe}</span>
                </label>
              </li>
            ))}
          </ol>
          <button className="rd-btn" onClick={() => setAsked({})} disabled={!Object.values(asked).some(Boolean)}>Start again for the next story</button>
        </div>
        <p className="rd-muted">
          Listen for “we” with no “I”, a long setup with little action, and no result. Ask about it before you score it.
        </p>
    </div>
  )
}
