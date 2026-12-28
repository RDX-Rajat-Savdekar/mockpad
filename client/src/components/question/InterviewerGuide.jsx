import { useEffect, useState } from 'react'
import { GUIDES } from '../../data/interviewGuides'
import { guideFor } from '../../data/rounds'
import { useQuestionFile } from '../../hooks/useQuestionFile'
import { useRevealedFollowUps, useSharedValue } from '../../hooks/useSharedValue'
import { asNumber, timerElapsed } from '../../utils/timer'
import LoadState from './LoadState'
import PlainText from './PlainText'

// Everyone in the room receives the whole shared document, so nothing loaded here
// may be written to it. Revealing a follow-up shares only its position in the list.
export default function InterviewerGuide({ sharedMap, interviewType }) {
  const questionId = useSharedValue(sharedMap, 'questionId')
  const startedAs = useSharedValue(sharedMap, 'round')
  const { data: question, failed, retry } = useQuestionFile(questionId ? `prompt/${questionId}` : null)

  if (questionId && !question) return <div style={styles.body}><LoadState failed={failed} retry={retry} what="the guide" /></div>

  const guideId = guideFor({ questionType: question?.type, startedAs, interviewType })
  return (
    <div key={questionId} style={styles.body} tabIndex={0} role="region" aria-label="Interviewer guide">
      <PhaseGuide key={guideId} guide={GUIDES[guideId]} sharedMap={sharedMap} />
      {question && <QuestionNotes question={question} sharedMap={sharedMap} />}
    </div>
  )
}

function formatClock(ms) {
  const seconds = Math.floor(ms / 1000)
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

function PhaseGuide({ guide, sharedMap }) {
  const [elapsed, setElapsed] = useState(() => timerElapsed(sharedMap))
  const [picked, setPicked] = useState(null) // phase the interviewer moved to by hand

  useEffect(() => {
    const id = setInterval(() => setElapsed(timerElapsed(sharedMap)), 500)
    return () => clearInterval(id)
  }, [sharedMap])

  const { phases } = guide
  const last = phases.length - 1
  // Stretch the phases to fit a round of a different length.
  const duration = asNumber(useSharedValue(sharedMap, 'timerDuration'), null)
  const minute = duration ? duration / phases[last].end : 60_000
  const timed = phases.findIndex((phase) => elapsed < phase.end * minute)
  const current = timed === -1 ? last : timed
  const index = picked ?? current
  const phase = phases[index]
  const left = phase.end * minute - elapsed

  let clock = 'Start the timer to follow the phases'
  if (elapsed > 0) {
    clock = `${formatClock(elapsed)} elapsed`
    if (index === current) clock += left > 0 ? ` · ${formatClock(left)} left in phase` : ' · time is up'
  }

  return (
    <>
      <div style={styles.phaseRow}>
        <span style={styles.phaseName}>{phase.name}</span>
        <span style={styles.count}>{index + 1}/{phases.length}</span>
        <div style={{ flex: 1 }} />
        {picked !== null && picked !== current && (
          <button onClick={() => setPicked(null)} style={styles.btn}>Follow timer</button>
        )}
        <button onClick={() => setPicked(index - 1)} disabled={index === 0} aria-label="Previous phase" style={styles.btn}>‹</button>
        <button onClick={() => setPicked(index + 1)} disabled={index === last} aria-label="Next phase" style={styles.btn}>›</button>
      </div>
      <div style={styles.muted}>{clock}</div>

      <div style={styles.heading}>Look for</div>
      <ul style={styles.watch}>
        {phase.watch.map((item) => <li key={item}>{item}</li>)}
      </ul>

      <NextHint key={index} hints={phase.hints} label={guide.hintLabel ?? 'Hint'} />
      <div style={styles.source}>General guidance for {guide.label.toLowerCase()} rounds, not for this question</div>
    </>
  )
}

function NextHint({ hints, label }) {
  const [level, setLevel] = useState(0)
  if (!hints.length) return null
  return (
    <div style={styles.hint}>
      <div style={styles.hintRow}>
        <span style={styles.hintLabel}>{label} {level + 1} of {hints.length}</span>
        {level > 0 && <button onClick={() => setLevel(level - 1)} style={styles.btn}>Back</button>}
        {level < hints.length - 1 && <button onClick={() => setLevel(level + 1)} style={styles.btn}>Next</button>}
      </div>
      “{hints[level]}”
    </div>
  )
}

function QuestionNotes({ question, sharedMap }) {
  const guide = useQuestionFile(question.hasGuide ? `guide/${question.id}` : null)
  const followUps = useQuestionFile(question.hasFollowUps ? `followups/${question.id}` : null)
  const { approach, code, complexity, lookFor = [], pitfalls = [] } = guide.data ?? {}

  return (
    <>
      <div style={styles.divider}>Notes for this question{question.source && `, written by ${question.source}`}</div>
      {!question.hasGuide && (
        <div style={styles.muted}>QBank has no answer notes for this question, so there is only the general guidance above.</div>
      )}
      {question.hasGuide && !guide.data && <LoadState failed={guide.failed} retry={guide.retry} what="the notes" />}
      {lookFor.length > 0 && (
        <Section title={`What to look for (${lookFor.length})`}>
          <ul style={styles.watch}>{lookFor.map((item) => <li key={item}>{item}</li>)}</ul>
        </Section>
      )}
      {(approach || code) && (
        <Section title="Solution">
          {approach && <div style={styles.text}><PlainText text={approach} /></div>}
          {code && <pre style={styles.code} tabIndex={0}>{code}</pre>}
        </Section>
      )}
      {complexity && (
        <Section title="Complexity">
          {complexity.time && <div style={styles.text}>Time: <PlainText text={complexity.time} /></div>}
          {complexity.space && <div style={styles.text}>Space: <PlainText text={complexity.space} /></div>}
        </Section>
      )}
      {pitfalls.length > 0 && (
        <Section title={`Pitfalls (${pitfalls.length})`}>
          <ul style={styles.watch}>{pitfalls.map((item, i) => <li key={i}><PlainText text={item} /></li>)}</ul>
        </Section>
      )}
      {question.hasFollowUps && !followUps.data && (
        <LoadState failed={followUps.failed} retry={followUps.retry} what="the follow-ups" />
      )}
      {followUps.data && <FollowUps items={followUps.data} sharedMap={sharedMap} />}
    </>
  )
}

function FollowUps({ items, sharedMap }) {
  const revealed = useRevealedFollowUps(sharedMap)
  return (
    <Section title={`Follow-ups (${items.length})`}>
      {items.map((item, i) => (
        <div key={i} style={styles.followUp}>
          <div style={{ ...styles.text, flex: 1 }}><PlainText text={item} /></div>
          {revealed.includes(i) ? (
            <span style={styles.shown}>Shown</span>
          ) : (
            <button onClick={() => sharedMap.set('questionFollowUps', [...revealed, i])} style={styles.btn}>
              Show to candidate
            </button>
          )}
        </div>
      ))}
    </Section>
  )
}

function Section({ title, children }) {
  return (
    <details style={styles.section}>
      <summary style={styles.summary}>{title}</summary>
      <div style={{ padding: '4px 0 6px 14px' }}>{children}</div>
    </details>
  )
}

const text = { fontSize: 'var(--text-md)', lineHeight: 1.6, color: 'var(--text)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }

const styles = {
  body: { flex: 1, overflow: 'auto', padding: 'var(--space-2) var(--space-3) var(--space-3)' },
  phaseRow: { display: 'flex', alignItems: 'center', gap: '6px' },
  phaseName: { fontSize: 'var(--text-lg)', fontWeight: 600, color: 'var(--text-strong)' },
  count: { fontSize: 'var(--text-xs)', color: 'var(--text-muted)' },
  muted: { fontSize: 'var(--text-md)', color: 'var(--text-muted)', lineHeight: 1.6 },
  heading: { fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-muted)', margin: 'var(--space-2) 0 var(--space-1)' },
  watch: { ...text, whiteSpace: 'normal', paddingLeft: '16px' },
  hint: {
    ...text, marginTop: 'var(--space-2)', padding: 'var(--space-1) var(--space-2)', background: 'var(--accent-bg)',
    borderLeft: '2px solid var(--select)', borderRadius: '0 var(--radius-small) var(--radius-small) 0',
  },
  hintRow: { display: 'flex', alignItems: 'center', gap: '6px', minHeight: '22px' },
  hintLabel: { flex: 1, fontSize: 'var(--text-xs)', color: 'var(--select-text)' },
  source: { fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginTop: '8px' },
  divider: {
    fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-muted)',
    borderTop: '1px solid var(--border-subtle)', marginTop: 'var(--space-3)', padding: 'var(--space-2) 0 var(--space-1)',
  },
  section: { borderBottom: '1px solid var(--border-subtle)' },
  summary: { fontSize: 'var(--text-md)', color: 'var(--text)', padding: '5px 0', cursor: 'pointer' },
  text,
  code: {
    ...text, whiteSpace: 'pre', overflow: 'auto', background: 'var(--surface-sunken)', fontFamily: 'var(--font-code)',
    border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius)', padding: '8px', marginTop: '6px',
  },
  followUp: { display: 'flex', alignItems: 'flex-start', gap: '8px', padding: '4px 0' },
  shown: { fontSize: 'var(--text-xs)', color: 'var(--ok-text)', padding: '3px 0', flexShrink: 0 },
  btn: {
    background: 'none', border: '1px solid var(--border-control)', borderRadius: 'var(--radius)', color: 'var(--text)', flexShrink: 0,
    fontSize: 'var(--text-xs)', fontFamily: 'var(--font)', padding: '2px 8px', cursor: 'pointer',
  },
}
