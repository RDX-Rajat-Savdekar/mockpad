import { QUESTION_TYPES } from '../../data/interviewGuides'
import { useQuestionFile } from '../../hooks/useQuestionFile'
import { useRevealedFollowUps } from '../../hooks/useSharedValue'
import LoadState from './LoadState'
import PlainText from './PlainText'

// What everyone in the room sees.
export default function QuestionPrompt({ sharedMap, questionId, isInterviewer, onBrowse }) {
  const { data: question, failed, retry } = useQuestionFile(questionId ? `prompt/${questionId}` : null)

  if (!questionId) {
    return (
      <div style={styles.empty}>
        {isInterviewer ? (
          <>
            <span>No question yet. Everyone in the room will see the one you pick.</span>
            <button onClick={onBrowse} style={styles.primaryBtn}>Choose a question</button>
          </>
        ) : (
          <span>The interviewer has not picked a question yet.</span>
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

const text = { fontSize: '12px', lineHeight: 1.6, color: '#d4d4d4', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }

const styles = {
  body: { flex: 1, overflow: 'auto', padding: '10px 12px' },
  empty: {
    flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '10px',
    padding: '12px', color: '#aaa', fontSize: '12px', lineHeight: 1.6, overflow: 'auto',
  },
  primaryBtn: {
    background: '#1a3a5c', border: '1px solid #4a8abf', borderRadius: '4px', color: '#9cc8f8',
    fontSize: '12px', fontWeight: 'bold', fontFamily: 'var(--font)', padding: '4px 10px', cursor: 'pointer',
  },
  title: { fontSize: '14px', fontWeight: 'bold', color: '#e0e0e0', overflowWrap: 'anywhere' },
  meta: { fontSize: '11px', color: '#aaa', margin: '2px 0 10px' },
  heading: { fontSize: '11px', fontWeight: 'bold', color: '#aaa', margin: '12px 0 4px' },
  text,
  example: { ...text, background: '#181818', border: '1px solid #3a3a3a', borderRadius: '4px', padding: '6px 8px' },
  explanation: { color: '#aaa', marginTop: '4px' },
  label: { color: '#9cc8f8' },
  followUp: { ...text, borderLeft: '2px solid #569cd6', paddingLeft: '8px' },
}
