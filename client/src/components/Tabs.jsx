import { useEffect, useRef } from 'react'
import Icon from './room/Icon'
import '../styles/tabs.css'

// tabs: [{ id, label, onClose }]. Each tab shows the element with the id `panel-<id>`.
export default function Tabs({ label, tabs, active, onSelect, className = '', children }) {
  const listRef = useRef(null)

  // Tabs that do not fit scroll sideways, and the open one is always in sight.
  const shown = tabs.map((tab) => tab.id).join()
  useEffect(() => {
    const list = listRef.current
    const observer = new ResizeObserver(() => {
      list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    })
    observer.observe(list)
    return () => observer.disconnect()
  }, [active, shown])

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
    listRef.current.querySelectorAll('[role="tab"]')[to].focus()
  }

  return (
    <div className={`tab-row ${className}`}>
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        className="tab-list"
        onKeyDown={handleKeyDown}
        onWheel={(e) => { listRef.current.scrollLeft += e.deltaY }}
      >
        {tabs.map((tab) => (
          <div key={tab.id} role="presentation" className="tab">
            <button
              role="tab"
              aria-selected={tab.id === active}
              aria-controls={`panel-${tab.id}`}
              tabIndex={tab.id === active ? 0 : -1}
              onClick={() => onSelect(tab.id)}
            >
              {tab.label}
            </button>
            {tab.onClose && (
              <button className="icon-button" aria-label={`Close ${tab.label}`} onClick={tab.onClose}><Icon name="close" size={12} /></button>
            )}
          </div>
        ))}
      </div>
      {children}
    </div>
  )
}
