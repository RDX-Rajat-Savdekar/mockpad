import PlainText from '../question/PlainText'
import { ROUNDS } from '../../data/aicoding/projects'
import { setStep } from './round'

export default function TaskPanel({ doc, me, round, tests, canEdit }) {
  const { project, step, change } = round
  return (
    <div className="ai-panel">
      <h2>{project.title}</h2>
      <p>{project.summary}</p>
      <p className="ai-muted">{ROUNDS[project.kind].assistant}</p>

      {change && (
        <div className="ai-change">
          <h3>Changed requirement: {change.title}</h3>
          <p><PlainText text={change.text} /></p>
        </div>
      )}

      <ol className="ai-steps">
        {project.steps.map(({ name, minutes, task, tests: files }, i) => {
          const own = files && tests?.tests.filter((t) => files.includes(t.id.split('::')[0]))
          return (
            <li key={name} aria-current={i === step ? 'step' : undefined}>
              <div className="ai-step-head">
                <h3>{i + 1}. {name}</h3>
                <span className="ai-muted">{minutes} min</span>
                {canEdit && i !== step && (
                  <button className="ai-button" aria-label={`Go to step ${i + 1}, ${name}`} onClick={() => setStep(doc, i, name, me)}>Go here</button>
                )}
                {i === step && <span className="ai-now">Now</span>}
              </div>
              {i === step && <p><PlainText text={task} /></p>}
              {i === step && files && (
                <p className="ai-muted">
                  Tests for this step: {files.join(', ')}
                  {own?.length > 0 && ` (${own.filter((t) => t.status === 'passed').length} of ${own.length} passed)`}
                </p>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
