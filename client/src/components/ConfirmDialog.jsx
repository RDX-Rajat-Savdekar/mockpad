import { useEffect, useRef } from 'react'
import '../styles/dialog.css'

export default function ConfirmDialog({ title, message, confirmLabel, onConfirm, onCancel }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.showModal() }, [])

  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
      onCancel={(e) => {
        e.preventDefault()
        onCancel()
      }}
    >
      <h2 id="confirm-title">{title}</h2>
      <p id="confirm-message">{message}</p>
      <div>
        <button autoFocus onClick={onCancel}>Cancel</button>
        <button className="confirm-danger" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </dialog>
  )
}
