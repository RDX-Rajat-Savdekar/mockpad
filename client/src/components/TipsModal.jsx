import { getTips } from '../utils/tips'
import '../styles/dialog.css'

export default function TipsModal({ interviewType, onDismiss }) {
  const { heading, items } = getTips(interviewType)

  return (
    <div className="sheet-backdrop" onClick={onDismiss}>
      <div role="dialog" aria-modal="true" aria-label="Interview tips" className="sheet sheet-narrow" onClick={(e) => e.stopPropagation()}>
        <header><h2>{heading}</h2></header>
        <ul>
          {items.map((tip) => <li key={tip}>{tip}</li>)}
        </ul>
        <footer>
          <p />
          <button autoFocus onClick={onDismiss} className="button button-main">Got it</button>
        </footer>
      </div>
    </div>
  )
}
