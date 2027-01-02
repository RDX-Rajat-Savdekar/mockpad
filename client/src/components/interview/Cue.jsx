import { useEffect, useState } from 'react'
import { roundGuide } from '../../data/roundGuides'
import GuideDialog from '../GuideDialog'

const LATE_MIN = 2 // past the usual time before it is mentioned

// One short line about the step they are in. It changes when a step is done and never makes a
// sound, so that it does not interrupt anybody who is thinking.
export default function Cue({ kind, step, quiet, call }) {
  const [reading, setReading] = useState(false)
  const [late, setLate] = useState(false)
  const { steps } = roundGuide(kind)
  const [name, cue, by] = steps[step]

  useEffect(() => {
    const check = () => setLate(Boolean(by) && call.clockNow() > (by + LATE_MIN) * 60_000)
    check()
    const timer = setInterval(check, 5000)
    return () => clearInterval(timer)
  }, [by, call])

  const text = quiet
    ? 'Still thinking? Take your time. Press Hint if a nudge would help.'
    : late && step < steps.length - 1
      ? `Most people are done with this by minute ${by}. Finish it in a sentence and go on, or press Hint.`
      : cue
  return (
    <div className="iv-cue">
      <span>Step {step + 1} of {steps.length}</span>
      <p role="status"><b>{name}.</b> {text}</p>
      <button type="button" data-click="round_guide" onClick={() => setReading(true)}>Guide</button>
      {reading && <GuideDialog id={kind} onClose={() => setReading(false)} />}
    </div>
  )
}
