import { useSharedText } from '../../hooks/useSharedText'
import '../../styles/rounds.css'

const FIELDS = [
  { name: 'requirements', label: 'Requirements', hint: 'What it must do, how fast, how reliable, and what is out', rows: 7 },
  { name: 'estimates', label: 'Estimates', hint: 'Users, requests a second at the peak, storage a year', rows: 5 },
]

// Two texts in the room's document that everyone can type in at once.
export default function Requirements({ doc, readOnly }) {
  return (
    <div className="rd" role="region" aria-label="Requirements and estimates">
      <p className="rd-muted">Everyone in the room can see and edit this.</p>
      {FIELDS.map((field) => <Field key={field.name} doc={doc} readOnly={readOnly} {...field} />)}
    </div>
  )
}

function Field({ doc, name, label, hint, rows, readOnly }) {
  const props = useSharedText(doc.getText(name), 20_000)
  return (
    <label className="rd-field">
      <span>{label}</span>
      <small>{hint}</small>
      <textarea {...props} rows={rows} readOnly={readOnly} />
    </label>
  )
}
