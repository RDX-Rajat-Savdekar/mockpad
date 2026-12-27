import Icon from './Icon'

export default function OutputPanel({ output, open, onToggle, shortcut }) {
  return (
    <section className="output-panel" aria-label="Output">
      <button
        className="output-header"
        aria-expanded={open}
        aria-controls="output-text"
        onClick={onToggle}
        title={`${open ? 'Hide' : 'Show'} output (${shortcut})`}
      >
        <Icon name={open ? 'down' : 'up'} size={14} />Output
      </button>
      <pre id="output-text" className="output-text" tabIndex={0} aria-label="Run output" inert={!open}>
        {output || 'Hit Run to see output here'}
      </pre>
    </section>
  )
}
