import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { filterCommands, shortcutLabel } from '../../utils/commands'

export default function CommandPalette({ commands, isMac, onRun, onClose }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const listRef = useRef(null)
  const matches = filterCommands(commands, query)
  // The list can shrink while open, for example when the room's roles change.
  const index = Math.min(active, matches.length - 1)

  // A layout effect, because close() can only hand focus back while the dialog is still in the page.
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    inputRef.current.focus()
    return () => dialog.close()
  }, [])

  useEffect(() => {
    listRef.current?.children[index]?.scrollIntoView({ block: 'nearest' })
  }, [index, query])

  function handleKeyDown(e) {
    const last = matches.length - 1
    const to = {
      ArrowDown: index >= last ? 0 : index + 1,
      ArrowUp: index <= 0 ? last : index - 1,
      PageDown: Math.min(last, index + 8),
      PageUp: Math.max(0, index - 8),
    }[e.key]
    if (to !== undefined) {
      e.preventDefault()
      setActive(to)
    } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      // Otherwise the same key press also reaches whatever gets the focus next.
      e.preventDefault()
      if (matches[index]) onRun(matches[index].id)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="palette"
      aria-label="Commands"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => e.target === dialogRef.current && onClose()}
    >
      <div className="palette-body">
        <input
          ref={inputRef}
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          aria-activedescendant={matches[index] && `command-${matches[index].id}`}
          aria-label="Search commands"
          placeholder="Search commands"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
          }}
          onKeyDown={handleKeyDown}
        />
        <div ref={listRef} id="palette-list" role="listbox" aria-label="Commands" className="palette-list">
          {matches.map((command, i) => (
            <div
              key={command.id}
              id={`command-${command.id}`}
              role="option"
              aria-selected={i === index}
              className="palette-option"
              onMouseMove={() => i !== index && setActive(i)}
              onClick={() => onRun(command.id)}
            >
              <span>{command.label}</span>
              {shortcutLabel(command.id, isMac) && <kbd>{shortcutLabel(command.id, isMac)}</kbd>}
            </div>
          ))}
        </div>
        <div className="palette-footer" role="status">
          {matches.length ? '↑ ↓ to move, Enter to run, Esc to close' : 'No command matches. Try another word.'}
        </div>
      </div>
    </dialog>
  )
}
