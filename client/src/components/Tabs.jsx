import { useRef } from 'react'
import '../styles/tabs.css'

// tabs: [{ id, label, controls }], where `controls` is the id of the panel it shows.
export default function Tabs({ label, tabs, active, onSelect, className = '', children }) {
  const listRef = useRef(null)

  function handleKeyDown(e) {
    const from = tabs.findIndex((tab) => tab.id === active)
    const to = {
      ArrowRight: (from + 1) % tabs.length,
      ArrowLeft: (from - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[e.key]
    if (to === undefined) return
    e.preventDefault()
    onSelect(tabs[to].id)
    listRef.current.children[to].focus()
  }

  return (
    <div className={`tab-row ${className}`}>
      <div ref={listRef} role="tablist" aria-label={label} className="tab-list" onKeyDown={handleKeyDown}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={tab.id === active}
            aria-controls={tab.controls}
            tabIndex={tab.id === active ? 0 : -1}
            onClick={() => onSelect(tab.id)}
            className="tab"
          >
            {tab.label}
          </button>
        ))}
      </div>
      {children}
    </div>
  )
}
