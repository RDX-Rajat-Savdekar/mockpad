import { useState } from 'react'
import ConfirmDialog from '../ConfirmDialog'
import { INTERVIEW_ROUNDS, anyQuestion, findInterviewRound } from '../../data/interview/questions'
import { deleteReport, loadReports } from '../../utils/interviewReports'
import { formatClock } from '../../utils/interviewClock'
import { CallFields, PresetPicker, ViewFields } from './SettingFields'

const SURPRISE = 'surprise'
const OWN = 'own'
const formatDate = (time) => new Date(time).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

export function CodeGate({ problem, busy, onUnlock }) {
  const [code, setCode] = useState('')
  return (
    <form className="iv-gate" onSubmit={(e) => { e.preventDefault(); onUnlock(code) }}>
      <label htmlFor="iv-code">Access code</label>
      <p className="iv-quiet">Every minute costs money, so the person who runs this site gives out the code. It is the same one as for the AI coding rounds.</p>
      <div>
        <input id="iv-code" type="password" autoComplete="current-password" required value={code} aria-invalid={Boolean(problem)} aria-describedby={problem ? 'iv-code-problem' : undefined} onChange={(e) => setCode(e.target.value)} />
        <button className="iv-main" disabled={busy || !code.trim()}>{busy ? 'Checking…' : 'Unlock'}</button>
      </div>
      {problem && <p id="iv-code-problem" role="alert" className="iv-problem">{problem}</p>}
    </form>
  )
}

function Reports({ onOpen }) {
  const [reports, setReports] = useState(loadReports)
  const [deleting, setDeleting] = useState(null)
  if (!reports.length) return null
  return (
    <section className="iv-reports">
      <h2>Your earlier interviews</h2>
      <p className="iv-quiet">Kept only in this browser, the newest 12.</p>
      <ul>
        {reports.map((report) => (
          <li key={report.startedAt}>
            <button type="button" onClick={() => onOpen(report)}>{report.round.label}, {formatDate(report.startedAt)}</button>
            <span>{formatClock(report.ms)} min</span>
            <button type="button" aria-label={`Delete the ${report.round.label} interview of ${formatDate(report.startedAt)}`} onClick={() => setDeleting(report)}>Delete</button>
          </li>
        ))}
      </ul>
      {deleting && (
        <ConfirmDialog
          title="Delete this interview?"
          message="Its report is removed from this browser and cannot be brought back."
          confirmLabel="Delete"
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            deleteReport(deleting.startedAt)
            setDeleting(null)
            setReports(loadReports())
          }}
        />
      )}
    </section>
  )
}

export default function Setup({ problem, busy, settings, onSettings, firstRound, onStart, onOpenReport }) {
  const [roundId, setRoundId] = useState(findInterviewRound(firstRound)?.id ?? 'coding')
  const [pick, setPick] = useState(SURPRISE) // or a question's title, or OWN
  const [own, setOwn] = useState('')
  const round = findInterviewRound(roundId)

  function handleStart(event) {
    event.preventDefault()
    const question = pick === OWN
      ? { title: 'Your question', text: own.trim() }
      : round.questions.find((q) => q.title === pick) ?? anyQuestion(round)
    onStart({ round, question })
  }

  return (
    <>
      <form className="iv-setup" onSubmit={handleStart}>
        <fieldset className="iv-choices">
          <legend>Round</legend>
          {INTERVIEW_ROUNDS.map(({ id, label, about }) => (
            <label key={id}>
              <input type="radio" name="round" checked={id === roundId} onChange={() => { setRoundId(id); if (pick !== OWN) setPick(SURPRISE) }} />
              <b>{label}</b>
              <span>{about}</span>
            </label>
          ))}
        </fieldset>
        <div className="iv-fields">
          <label>
            Question
            <select value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value={SURPRISE}>Surprise me</option>
              {round.questions.map(({ title }) => <option key={title}>{title}</option>)}
              <option value={OWN}>Write my own</option>
            </select>
          </label>
        </div>
        {pick === OWN && (
          <label className="iv-own">
            Your question
            <textarea required minLength={10} maxLength={3000} rows={3} value={own} onChange={(e) => setOwn(e.target.value)} />
          </label>
        )}
        <PresetPicker settings={settings} onChange={onSettings} />
        <details>
          <summary>Voices and more options</summary>
          <CallFields settings={settings} onChange={onSettings} />
          <ViewFields settings={settings} onChange={onSettings} />
        </details>
        <button className="iv-main" disabled={busy}>{busy ? 'Starting…' : 'Start talking'}</button>
        {problem && <p role="alert" className="iv-problem">{problem}</p>}
        <p className="iv-quiet">Headphones work best. What you say, type and draw goes to Meta’s AI service. MockPad keeps none of it on its server; your report stays in this browser.</p>
      </form>
      <Reports onOpen={onOpenReport} />
    </>
  )
}
