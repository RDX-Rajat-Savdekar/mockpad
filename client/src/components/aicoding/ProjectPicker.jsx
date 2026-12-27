import { useState } from 'react'
import ConfirmDialog from '../ConfirmDialog'
import { PROJECTS, ROUNDS } from '../../data/aicoding/projects'
import { loadStarter } from '../../data/aicoding/loadProject'
import { startRound } from './round'

export default function ProjectPicker({ doc, me, kind, canStart, replacing, onClose }) {
  const [starting, setStarting] = useState(null) // project id
  const [failed, setFailed] = useState(false)
  const [confirming, setConfirming] = useState(null) // project

  if (!canStart) {
    return (
      <div className="ai-picker ai-picker-waiting">
        <h2>AI coding round</h2>
        <p>The interviewer has not chosen a project yet. It opens here for everyone when they do.</p>
      </div>
    )
  }

  async function start(project) {
    setConfirming(null)
    setFailed(false)
    setStarting(project.id)
    try {
      const files = await loadStarter(project.id)
      startRound(doc, project, files, me)
      onClose()
    } catch {
      setFailed(true)
    }
    setStarting(null)
  }

  const kinds = kind === 'open' ? ['open', 'closed'] : ['closed', 'open']
  return (
    <div className="ai-picker">
      <div className="ai-picker-head">
        <h2>Choose a project for the AI coding round</h2>
        {replacing && <button className="ai-button" onClick={onClose}>Back to the project</button>}
      </div>
      {failed && <p role="alert" className="ai-error">The project could not be loaded. Check your connection and try again.</p>}
      {kinds.map((id) => (
        <section key={id}>
          <h3>{ROUNDS[id].label} <span className="ai-muted">{ROUNDS[id].minutes} min</span></h3>
          <p className="ai-muted">{ROUNDS[id].assistant}</p>
          <ul className="ai-cards">
            {PROJECTS.filter((project) => project.kind === id).map((project) => (
              <li key={project.id} className="ai-card">
                <h4>{project.title}</h4>
                <p>{project.summary}</p>
                <button
                  className="ai-button ai-button-primary"
                  aria-label={`Start ${project.title}`}
                  disabled={starting !== null}
                  onClick={() => (replacing ? setConfirming(project) : start(project))}
                >
                  {starting === project.id ? 'Starting…' : 'Start'}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {confirming && (
        <ConfirmDialog
          title={`Start ${confirming.title}?`}
          message="This removes the current project's files, the assistant conversation and the timeline for everyone."
          confirmLabel="Replace project"
          onConfirm={() => start(confirming)}
          onCancel={() => setConfirming(null)}
        />
      )}
    </div>
  )
}
