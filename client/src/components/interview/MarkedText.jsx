import { useRef } from 'react'

// A text field in which the parts the AI commented on are marked. The marks lie behind a
// see-through field, with the same text in the same places.
export default function MarkedText({ id, value, onChange, quotes, label, ...rest }) {
  const marksRef = useRef(null)
  const spots = quotes.map((quote) => ({ from: value.indexOf(quote), to: value.indexOf(quote) + quote.length })).filter(({ from }) => from >= 0).sort((a, b) => a.from - b.from)
  const parts = []
  let at = 0
  for (const { from, to } of spots) {
    if (from < at) continue
    parts.push(value.slice(at, from), <mark key={from}>{value.slice(from, to)}</mark>)
    at = to
  }
  parts.push(`${value.slice(at)}\n`)

  return (
    <div className="iv-marked">
      <div ref={marksRef} className="iv-marks" aria-hidden="true">{parts}</div>
      <textarea
        id={id}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        onScroll={(e) => { marksRef.current.scrollTop = e.target.scrollTop }}
        {...rest}
      />
    </div>
  )
}
