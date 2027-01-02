import { QUESTION_TYPES } from '../../data/interviewGuides'
import { HABITS, roundGuide } from '../../data/roundGuides'
import { useQuestionFile } from '../../hooks/useQuestionFile'
import { useRevealedFollowUps } from '../../hooks/useSharedValue'
import LoadState from './LoadState'
import PlainText from './PlainText'

// What everyone in the room sees.
export default function QuestionPrompt({ sharedMap, questionId, isInterviewer, guideId, onBrowse }) {
  const { data: question, failed, retry } = useQuestionFile(questionId ? `prompt/${questionId}` : null)

  if (!questionId) {
    return (
      <div className="empty-state">
        {isInterviewer ? (
          <>
            <h3>No question yet</h3>
            <p>Everyone in the room will see the one you pick.</p>
            <button onClick={onBrowse} className="button button-main">Choose a question</button>
            <p>Then use Copy link to invite the candidate, and start the timer when they are ready.</p>
          </>
        ) : (
          <>
            <h3>Waiting for the question</h3>
            <p>It appears here when the interviewer picks one.</p>
            <h3>While you wait</h3>
            <ul>{(roundGuide(guideId)?.steps.map(([, cue]) => cue) ?? HABITS).map((tip) => <li key={tip}>{tip}</li>)}</ul>
          </>
        )}
      </div>
    )
  }
  if (!question) return <div style={styles.body}><LoadState failed={failed} retry={retry} what="the question" /></div>

  return (
    <div style={styles.body} tabIndex={0} role="region" aria-label="Question">
      <div style={styles.title}>{question.title}</div>
      <div style={styles.meta}>
        {QUESTION_TYPES[question.type]?.label}
        {question.difficulty !== 'unknown' && ` · ${question.difficulty}`}
        {question.source && ` · Written by ${question.source}`}
      </div>
      <div style={styles.text}><PlainText text={question.prompt} /></div>

      {question.examples.map((example, i) => (
        <div key={i}>
          <div style={styles.heading}>Example {i + 1}</div>
          <div style={styles.example}>
            <div><span style={styles.label}>Input  </span>{example.input}</div>
            <div><span style={styles.label}>Output </span>{example.output}</div>
            {example.explanation && <div style={styles.explanation}><PlainText text={example.explanation} /></div>}
          </div>
        </div>
      ))}

      {question.constraints && (
        <>
          <div style={styles.heading}>Constraints</div>
          <div style={styles.text}><PlainText text={question.constraints} /></div>
        </>
      )}

      {question.hasFollowUps && <RevealedFollowUps sharedMap={sharedMap} questionId={questionId} />}
    </div>
  )
}

function RevealedFollowUps({ sharedMap, questionId }) {
  const revealed = useRevealedFollowUps(sharedMap)
  return revealed.map((index, i) => (
    <div key={index}>
      <div style={styles.heading}>Follow-up {i + 1}</div>
      <FollowUp path={`followups/${questionId}/${index}`} />
    </div>
  ))
}

// One file each, so the candidate's browser never receives one that is not shown yet.
function FollowUp({ path }) {
  const { data, failed, retry } = useQuestionFile(path)
  if (data === null) return <LoadState failed={failed} retry={retry} what="the follow-up" />
  return <div style={styles.followUp}><PlainText text={data} /></div>
}

const text = { fontSize: 'var(--text-md)', lineHeight: 1.6, color: 'var(--text)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }

const styles = {
  body: { flex: 1, overflow: 'auto', padding: 'var(--space-2) var(--space-3) var(--space-3)' },
  title: { fontSize: 'var(--text-lg)', fontWeight: 600, color: 'var(--text-strong)', overflowWrap: 'anywhere' },
  meta: { fontSize: 'var(--text-xs)', color: 'var(--text-muted)', margin: '2px 0 10px' },
  heading: { fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-muted)', margin: 'var(--space-3) 0 var(--space-1)' },
  text,
  example: { ...text, fontFamily: 'var(--font-code)', background: 'var(--surface-sunken)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius)', padding: 'var(--space-2)' },
  explanation: { color: 'var(--text-muted)', marginTop: 'var(--space-1)', fontFamily: 'var(--font)' },
  label: { color: 'var(--select-text)' },
  followUp: { ...text, borderLeft: '2px solid var(--select)', paddingLeft: '8px' },
}
