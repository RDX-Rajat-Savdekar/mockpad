import { useEffect, useState } from 'react'
import ConfirmDialog from '../ConfirmDialog'
import PlainText from '../question/PlainText'
import { loadInterviewerPack } from '../../data/aicoding/loadProject'
import { revealChange } from './round'

function clock(ms) {
  const seconds = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

const short = (text) => (text.length > 160 ? `${text.slice(0, 160)}…` : text)

function describe(entry, kind) {
  switch (entry.type) {
    case 'start': return `${entry.name} started the round`
    case 'step': return `${entry.name} moved to “${entry.text}”`
    case 'question': return `${entry.name} asked: ${short(entry.text)}`
    case 'decision':
      if (kind === 'closed') return `${entry.name} ${entry.accepted ? 'used' : 'did not use'} a suggestion`
      return `${entry.name} ${entry.accepted ? 'accepted' : 'rejected'} an edit to ${entry.text}`
    case 'tests':
      if (entry.outcome !== 'finished') return `${entry.name} ran the tests, which ended early (${entry.outcome})`
      return `${entry.name} ran the tests: ${entry.passed} passed, ${entry.failed} failed`
    case 'reveal': return `${entry.name} revealed the changed requirement`
    case 'paste': return `${entry.name} pasted ${entry.lines} line${entry.lines === 1 ? '' : 's'}`
    default: return null
  }
}

// Only ever drawn for the interviewer, and the notes are only loaded here. Nothing from
// them enters the shared document until the interviewer reveals the change.
export default function InterviewerPanel({ doc, me, round, log, onChangeProject }) {
  const { project, step, change, startedAt } = round
  const [attempt, setAttempt] = useState(0)
  const [pack, setPack] = useState(null)
  const [failed, setFailed] = useState(false)
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    let current = true
    loadInterviewerPack(project.id).then(
      (loaded) => { if (current) { setPack(loaded); setFailed(false) } },
      () => current && setFailed(true),
    )
    return () => { current = false }
  }, [project.id, attempt])

  const count = (test) => log.filter(test).length
  const events = log.map((entry) => ({ entry, text: describe(entry, project.kind) })).filter(({ text }) => text)

  return (
    <div className="ai-panel">
      {failed && (
        <p className="ai-error">
          Your notes could not be loaded. <button className="ai-button" onClick={() => setAttempt(attempt + 1)}>Try again</button>
        </p>
      )}
      {!pack && !failed && <p className="ai-muted" role="status">Loading your notes…</p>}
      {pack && (
        <>
          <h3>Look for now: {project.steps[step].name}</h3>
          <ul className="ai-bullets">
            {pack.steps[step].map((note) => <li key={note}><PlainText text={note} /></li>)}
          </ul>

          {pack.change && (
            <div className="ai-change">
              <h3>Changed requirement: {pack.change.title}</h3>
              <p><PlainText text={pack.change.text} /></p>
              {change
                ? <p className="ai-decision" data-accepted>Everyone can see this now, with new tests.</p>
                : <button className="ai-button ai-button-primary" onClick={() => setConfirming(true)}>Reveal to everyone</button>}
            </div>
          )}

          <h3>Questions to ask</h3>
          <ul className="ai-bullets">{pack.followUps.map((q) => <li key={q}>{q}</li>)}</ul>

          <details>
            <summary>Reference solution</summary>
            {Object.entries(pack.referenceFiles).map(([path, text]) => (
              <div key={path}><h4>{path}</h4><pre tabIndex={0}>{text}</pre></div>
            ))}
          </details>
        </>
      )}

      <h3>Timeline</h3>
      <p className="ai-muted">
        Questions: {count((e) => e.type === 'question')}. Suggestions accepted: {count((e) => e.type === 'decision' && e.accepted)},{' '}
        rejected: {count((e) => e.type === 'decision' && !e.accepted)}. Test runs: {count((e) => e.type === 'tests')}.
      </p>
      <ol className="ai-timeline">
        {events.map(({ entry, text }) => (
          <li key={entry.id}><time>{clock(entry.at - startedAt)}</time> <span>{text}</span></li>
        ))}
      </ol>

      <button className="ai-button" onClick={onChangeProject}>Change project</button>

      {confirming && (
        <ConfirmDialog
          title="Reveal the changed requirement?"
          message="Everyone sees it under Task, and its tests are added to the project. This cannot be undone."
          confirmLabel="Reveal"
          onConfirm={() => {
            setConfirming(false)
            revealChange(doc, pack, me)
          }}
          onCancel={() => setConfirming(false)}
        />
      )}
    </div>
  )
}
