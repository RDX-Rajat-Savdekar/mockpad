import { useRef } from 'react'

const GAP = 6
const EDGE = 8 // the least space to leave at the side of the window

// A button and the panel it opens below itself. The browser closes the panel on Escape or
// a click elsewhere, and its own buttons close it with closePopover.
export default function Popover({ id, label, width, trigger, children, ...button }) {
  const buttonRef = useRef(null)
  const panelRef = useRef(null)

  function place(e) {
    if (e.newState !== 'open') return
    const { bottom, right } = buttonRef.current.getBoundingClientRect()
    const fits = Math.min(width, window.innerWidth - 2 * EDGE)
    const { style } = panelRef.current
    style.width = `${fits}px`
    style.top = `${bottom + GAP}px`
    style.left = `${Math.max(EDGE, right - fits)}px`
  }

  return (
    <>
      <button ref={buttonRef} popoverTarget={id} {...button}>{trigger}</button>
      <div ref={panelRef} id={id} popover="auto" className="popover" role="group" aria-label={label} onBeforeToggle={place}>
        {children}
      </div>
    </>
  )
}
