import Icon from './Icon'

// An icon is lit while its section is on screen, and clicking a lit one hides the panel.
export default function ActivityBar({ isInterviewer, sideOpen, sideTab, onShow, onHide, onSummary, onHelp, hideShortcut }) {
  const sections = [
    { id: 'question', label: 'Question' },
    isInterviewer && { id: 'guide', label: 'Guide' },
    { id: 'notes', label: 'Notes' },
    { id: 'resources', label: 'Resources' },
  ].filter(Boolean)

  return (
    <nav className="activity-bar" aria-label="Side panel sections">
      {sections.map(({ id, label }) => {
        const lit = sideOpen && (id === 'question' || id === sideTab)
        return (
          <button
            key={id}
            className="activity-button"
            aria-label={label}
            aria-pressed={lit}
            data-tip={lit ? `${label}: hide side panel (${hideShortcut})` : label}
            onClick={() => (lit ? onHide() : onShow(id))}
          >
            <Icon name={id} size={22} />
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
