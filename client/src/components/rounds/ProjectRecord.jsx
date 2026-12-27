import { testSummary } from '../../utils/projectRecord'

// An AI coding round as it was when it was saved.
export default function ProjectRecord({ project: { change, files, tests, timeline } }) {
  return (
    <>
      <div>
        <h3>Last test run</h3>
        <p>{testSummary(tests)}</p>
        {tests?.results.length > 0 && (
          <details>
            <summary>Each test</summary>
            <ul className="rd-plain">{tests.results.map(({ id, status }, i) => <li key={i}>{status}: {id}</li>)}</ul>
          </details>
        )}
      </div>
      {change && <div><h3>Changed requirement: {change.title}</h3><p className="rd-text">{change.text}</p></div>}
      {timeline.length > 0 && (
        <details>
          <summary>Timeline ({timeline.length})</summary>
          <ol className="rd-plain">{timeline.map(({ at, text }, i) => <li key={i}><span className="rd-muted">{at}</span> {text}</li>)}</ol>
        </details>
      )}
      <div>
        <h3>Project files</h3>
        {files.map(({ path, text }) => (
          <details key={path}><summary>{path}</summary><pre tabIndex={0}>{text}</pre></details>
        ))}
      </div>
    </>
  )
}
