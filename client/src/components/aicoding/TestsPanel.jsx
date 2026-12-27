import { useState } from 'react'
import { asText } from '../../utils/sharedValues'
import { isTestFile } from './round'

const OUTCOMES = {
  timeout: 'Stopped after 20 seconds. Check for an endless loop, then run again.',
  stopped: 'Stopped.',
  crashed: 'The tests stopped responding, probably from using too much memory. Check the code, then run again.',
  'too-long': 'Stopped because the code printed too much. Print less, then run again.',
}

const LABELS = { passed: 'Passed', skipped: 'Skipped', running: 'Did not finish' }
const labelOf = (status) => LABELS[status] ?? 'Failed'

// tests/test_bank.py::test_a_parcel_can_be_collected → [file, 'a parcel can be collected']
function split(id) {
  const [file, ...rest] = id.split('::')
  return [file, rest.join(' ').replace(/^test_/, '').replaceAll('_', ' ') || 'The file could not be loaded']
}

function byFile(tests) {
  const groups = new Map()
  for (const test of tests) {
    const [file, name] = split(test.id)
    if (!groups.has(file)) groups.set(file, [])
    groups.get(file).push({ ...test, name })
  }
  return [...groups]
}

export default function TestsPanel({ files, starter, tests, runner, testRunner, canEdit, isPresent }) {
  const [closed, setClosed] = useState(false)
  const mine = runner.status !== null
  const other = !mine && testRunner && isPresent(testRunner.client) ? asText(testRunner.name, 'Someone') : null
  const interrupted = !mine && !other && Boolean(testRunner)
  const changed = Object.keys(starter).filter((path) => isTestFile(path) && files[path] !== starter[path])
  const passed = tests?.tests.filter((t) => t.status === 'passed').length
  const total = tests?.tests.filter((t) => t.status !== 'skipped').length

  let summary = 'Not run yet'
  if (mine) summary = runner.status === 'loading' ? 'Loading Python. The first time can take a few seconds.' : 'Running…'
  else if (other) summary = `${other} is running the tests…`
  else if (tests && total && tests.outcome !== 'finished') summary = `Ended early, ${passed} passed`
  else if (tests && total) summary = `${passed} of ${total} passed`
  else if (tests) summary = 'No results'

  return (
    <section className="ai-tests" data-closed={closed} aria-label="Tests">
      <div className="ai-tests-head">
        <button className="ai-tab" aria-expanded={!closed} onClick={() => setClosed(!closed)}>{closed ? '▸' : '▾'} Tests</button>
        <span role="status" className="ai-tests-summary">{summary}</span>
        {mine && <button className="ai-button ai-button-stop" onClick={runner.stop}>Stop</button>}
        {canEdit && (
          <button className="ai-button ai-button-primary" disabled={mine || Boolean(other)} onClick={runner.run}>
            Run tests
          </button>
        )}
      </div>
      {!closed && (
        <div className="ai-tests-body">
          {interrupted && <p className="ai-warning">The last run was interrupted because the person running it left. Run the tests again.</p>}
          {changed.length > 0 && <p className="ai-warning">Changed since the start: {changed.join(', ')}</p>}
          {tests?.outcome === 'failed' && <p className="ai-error">The tests could not run: {tests.error}. Try again in a minute.</p>}
          {OUTCOMES[tests?.outcome] && <p className="ai-warning">{OUTCOMES[tests.outcome]}</p>}
          {!tests && !interrupted && <p className="ai-muted">Run the tests to see which parts work. They run in your browser, and everyone here sees the result.</p>}
          {tests && byFile(tests.tests).map(([file, list]) => (
            <div key={file}>
              <h3>{file}</h3>
              <ul>
                {list.map((test) => <Test key={test.id} test={test} />)}
              </ul>
            </div>
          ))}
          {tests?.output.trim() && (
            <details>
              <summary>Full output</summary>
              <pre>{tests.output}</pre>
            </details>
          )}
        </div>
      )}
    </section>
  )
}

function Test({ test }) {
  const title = <><b data-status={test.status}>{labelOf(test.status)}</b> {test.name}</>
  if (!test.message) return <li className="ai-test">{title}</li>
  return (
    <li className="ai-test">
      <details>
        <summary>{title}</summary>
        <pre>{test.message}</pre>
      </details>
    </li>
  )
}
