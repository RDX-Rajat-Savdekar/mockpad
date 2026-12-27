// On a phone there is room for one panel at a time, so this switches between all of them.
export default function PhoneNav({ top, panels, active, onSelect }) {
  return (
    <nav className="phone-nav" aria-label="Panels">
      {[top, ...panels.side, ...panels.editor, ...panels.bottom].map(({ id, label, isNew }) => (
        <button key={id} aria-current={id === active || undefined} onClick={() => onSelect(id)}>{label}{isNew && ' (new)'}</button>
      ))}
    </nav>
  )
}
