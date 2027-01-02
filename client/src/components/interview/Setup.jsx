import { useState } from 'react'
import ConfirmDialog from '../ConfirmDialog'
import GuideDialog from '../GuideDialog'
import { INTERVIEW_ROUNDS, anyQuestion, findInterviewRound } from '../../data/interview/questions'
import { QUESTION_TYPES } from '../../data/interviewGuides'
import { roundGuide } from '../../data/roundGuides'
import { loadQuestionFile } from '../../hooks/useQuestionFile'
import { SPOKEN_TYPES, firstTypeOf, fromQBank, kindOf } from '../../utils/interviewQuestion'
import { deleteReport, loadReports } from '../../utils/interviewReports'
import { formatClock } from '../../utils/interviewClock'
import PlainText from '../question/PlainText'
import QuestionBrowser from '../question/QuestionBrowser'
import { CallFields, ModePicker, ViewFields } from './SettingFields'

const SURPRISE = 'surprise'
const OWN = 'own'
const QBANK = 'qbank'
const formatDate = (time) => new Date(time).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

// Answer notes only help the interviewer, so the interview starts without them if need be.
function loadNotes({ id, hasGuide, hasFollowUps }) {
  const load = (name, wanted) => (wanted ? loadQuestionFile(`${name}/${id}`).catch(() => null) : null)
  return Promise.all([load('guide', hasGuide), load('followups', hasFollowUps)])
}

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
  const [pick, setPick] = useState(SURPRISE) // or a question's title, OWN or QBANK
  const [found, setFound] = useState(null) // a question from QBank
  const [browsing, setBrowsing] = useState(false)
  const [loading, setLoading] = useState(false)
  const [own, setOwn] = useState('')
  const [reading, setReading] = useState(false)
  const round = findInterviewRound(roundId)
  const kind = kindOf(round, pick === QBANK ? fromQBank(found).question : null)

  function handleStart(event) {
    event.preventDefault()
    const question = pick === OWN
      ? { title: 'Your question', text: own.trim() }
      : round.questions.find((q) => q.title === pick) ?? anyQuestion(round)
    if (pick === QBANK) start(found)
    else onStart({ round, question })
  }

  async function start(picked) {
    setLoading(true)
    const notes = await loadNotes(picked)
    setLoading(false)
    onStart(fromQBank(picked, ...notes))
  }

  function choose(picked) {
    setFound(picked)
    setRoundId(fromQBank(picked).round.id)
    setPick(QBANK)
    setBrowsing(false)
    loadNotes(picked) // so that Start does not have to wait
  }

  function handlePick(event) {
    if (event.target.value === QBANK && !found) setBrowsing(true)
    else setPick(event.target.value)
  }

  return (
    <>
      <form className="iv-setup" onSubmit={handleStart}>
        <fieldset className="iv-choices">
          <legend>Round</legend>
          {INTERVIEW_ROUNDS.map(({ id, label, about }) => (
            <label key={id}>
              <input type="radio" name="round" checked={id === roundId} onChange={() => { setRoundId(id); setFound(null); if (pick !== OWN) setPick(SURPRISE) }} />
              <b>{label}</b>
              <span>{about}</span>
            </label>
          ))}
        </fieldset>
        <div className="iv-fields">
          <label>
            Question
            <select value={pick} onChange={handlePick}>
              <option value={SURPRISE}>Surprise me</option>
              {round.questions.map(({ title }) => <option key={title}>{title}</option>)}
              <option value={QBANK}>{found ? `QBank: ${found.title}` : 'From QBank…'}</option>
              <option value={OWN}>Write my own</option>
            </select>
          </label>
          <button type="button" data-click="browse_qbank" onClick={() => setBrowsing(true)}>Browse QBank</button>
        </div>
        {pick === QBANK && (
          <section className="iv-found" aria-label="Your question from QBank">
            <h3>{found.title}</h3>
            <p className="iv-quiet">
              {[QUESTION_TYPES[found.type].label, found.difficulty !== 'unknown' && found.difficulty, found.source && `written by ${found.source}`, found.hasGuide && 'the interviewer also has answer notes'].filter(Boolean).join(' · ')}
            </p>
            <p className="iv-question" tabIndex={0}><PlainText text={fromQBank(found).question.text} /></p>
          </section>
        )}
        {pick === OWN && (
          <label className="iv-own">
            Your question
            <textarea required minLength={10} maxLength={3000} rows={3} value={own} onChange={(e) => setOwn(e.target.value)} />
          </label>
        )}
        <section className="iv-found iv-brief" aria-label="About this round">
          <p><b>{roundGuide(kind).label}.</b> {roundGuide(kind).purpose}</p>
          <button type="button" data-click="round_guide" onClick={() => setReading(true)}>Read the guide</button>
        </section>
        <ModePicker settings={settings} onChange={onSettings} />
        <details>
          <summary>Voices and more options</summary>
          <CallFields settings={settings} onChange={onSettings} />
          <ViewFields settings={settings} onChange={onSettings} />
        </details>
        <button className="iv-main" data-click="start_interview" disabled={busy || loading}>{busy || loading ? 'Starting…' : 'Start talking'}</button>
        {problem && <p role="alert" className="iv-problem">{problem}</p>}
        <p className="iv-quiet">Headphones work best. What you say, type and draw goes to Meta’s AI service. Your report stays in this browser. MockPad’s server keeps none of it once the interview ends. If the server restarts while you talk, it saves the interview just long enough to go on, then deletes it.</p>
      </form>
      {reading && <GuideDialog id={kind} onClose={() => setReading(false)} />}
      {browsing && <QuestionBrowser types={SPOKEN_TYPES} startType={firstTypeOf(roundId)} onChoose={choose} onClose={() => setBrowsing(false)} />}
      <Reports onOpen={onOpenReport} />
    </>
  )
}
