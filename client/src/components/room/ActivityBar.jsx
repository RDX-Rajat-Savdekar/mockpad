import Icon from './Icon'

// One panel is open at a time. Its icon is lit, and pressing a lit one hides the panel.
export default function ActivityBar({ panels, layout, shortcut }) {
  return (
    <nav className="activity-bar" aria-label="Side panel">
      {panels.map(({ id, label, short, icon, isNew }) => {
        const lit = layout.sideOpen && id === layout.sideTab
        return (
          <button
            key={id}
            className="activity-button"
            aria-label={isNew ? `${label}, new` : label}
            aria-pressed={lit}
            title={lit ? `Hide ${label.toLowerCase()} (${shortcut('toggle-side')})` : label}
            onClick={() => (lit ? layout.toggleSide() : layout.show(id))}
          >
            <Icon name={icon} size={20} />
            <span>{short ?? label}</span>
            {isNew && <i className="activity-new" />}
          </button>
        )
      })}
    </nav>
  )
}
