import Icon from './Icon'

const QUESTION = { id: 'question', label: 'Question', icon: 'question' }

// An icon is lit while its section is on screen, and clicking a lit one hides the panel.
export default function ActivityBar({ panels, layout, onSummary, onHelp, shortcut }) {
  return (
    <nav className="activity-bar" aria-label="Side panel">
      {[QUESTION, ...panels].map(({ id, label, icon }) => {
        const lit = layout.sideOpen && (id === 'question' || id === layout.sideTab)
        return (
          <button
            key={id}
            className="activity-button"
            aria-label={label}
            aria-pressed={lit}
            data-tip={lit ? `${label}: hide side panel (${shortcut('toggle-side')})` : label}
            onClick={() => (lit ? layout.toggleSide() : layout.show(id))}
          >
            <Icon name={icon} size={22} />
          </button>
        )
      })}
      <div className="grow" />
      <button className="activity-button" aria-label="Summary" data-tip="Summary: view and download" onClick={onSummary}>
        <Icon name="summary" size={22} />
      </button>
      <button className="activity-button" aria-label="Help" data-tip="Help" onClick={onHelp}>
        <Icon name="help" size={22} />
      </button>
    </nav>
  )
}
