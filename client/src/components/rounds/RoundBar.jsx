import { useState } from 'react'
import { STORAGE_PROBLEMS } from '../../utils/browserStore'
import '../../styles/rounds.css'

// Which round this is, for everyone, and a copy to keep before the room is deleted.
// `onSave` returns null when saved, 'empty', or a key of STORAGE_PROBLEMS.
export default function RoundBar({ round, chosen, onSave }) {
  const [result, setResult] = useState(null) // { outcome }

  function save() {
    setResult({ outcome: onSave() })
  }

  const outcome = result?.outcome
  return (
    <div className="rd-bar">
      <strong>{round.label}</strong>
      {chosen && <span>{round.minutes} min · {round.ai ? 'AI allowed' : 'No AI'}</span>}
      <button className="rd-btn" onClick={save} title="Keep a copy in this browser’s history">Save copy</button>
      {result && (
        <p role="status" className={outcome && outcome !== 'empty' ? 'rd-error' : undefined}>
          {!outcome && 'Saved to History in this browser. Save again to update it.'}
          {outcome === 'empty' && 'Nothing to save yet.'}
          {outcome && outcome !== 'empty' && STORAGE_PROBLEMS[outcome]}
        </p>
      )}
    </div>
  )
}
