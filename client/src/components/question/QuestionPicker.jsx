import { useState } from 'react'
import { QUESTION_TYPES } from '../../data/interviewGuides'
import { findRound } from '../../data/rounds'
import QuestionBrowser from './QuestionBrowser'

// A room started as a round opens on that round's questions, while it is still that kind of room.
function startingType(sharedMap) {
  const round = findRound(sharedMap.get('round'))
  return round?.roomType === sharedMap.get('interviewType') ? round.questionType : ''
}

// Chooses the question for everyone in the room.
export default function QuestionPicker({ sharedMap, yText, onClose }) {
  const [pending, setPending] = useState(null) // { question, code, changed }

  function apply(question, useStarter) {
    yText.doc.transact(() => {
      sharedMap.set('questionId', question.id)
      sharedMap.delete('questionFollowUps')
      sharedMap.set('interviewType', QUESTION_TYPES[question.type]?.roomType ?? 'general')
      if (!useStarter) return
      if (question.starterLanguage) sharedMap.set('language', question.starterLanguage)
      yText.delete(0, yText.length)
      yText.insert(0, question.starter)
    })
    onClose()
  }

  function choose(question) {
    const code = yText.toString()
    if (question.starter && code.trim()) setPending({ question, code })
    else apply(question, Boolean(question.starter))
  }

  function replaceCode() {
    // Someone may have typed since the interviewer was asked.
    const code = yText.toString()
    if (code !== pending.code) setPending({ ...pending, code, changed: true })
    else apply(pending.question, true)
  }

  const lines = pending ? pending.code.trim().split('\n').length : 0

  return (
    <QuestionBrowser title={pending ? 'Replace the code in the editor?' : undefined} startType={startingType(sharedMap)} onChoose={choose} onClose={onClose}>
      {pending && (
        <div style={styles.confirm}>
          <p>
            “{pending.question.title}” comes with starter code, and the editor holds {lines} line{lines === 1 ? '' : 's'}.
            Replacing removes that code for everyone in the room.
          </p>
          {pending.changed && <p role="alert" style={styles.warning}>The code changed just now. Check it, then choose again.</p>}
          <div style={styles.actions}>
            <button autoFocus onClick={() => apply(pending.question, false)} style={styles.btn}>Keep current code</button>
            <button onClick={replaceCode} style={{ ...styles.btn, ...styles.dangerBtn }}>Replace with starter code</button>
            <button onClick={() => setPending(null)} style={styles.btn}>Back to questions</button>
          </div>
        </div>
      )}
    </QuestionBrowser>
  )
}

const button = {
  background: 'var(--control)', color: 'var(--text)', border: '1px solid var(--border-control)', borderRadius: 'var(--radius)',
  padding: '6px 12px', fontSize: 'var(--text-md)', fontFamily: 'var(--font)', cursor: 'pointer',
}

const styles = {
  confirm: { padding: '16px 14px', fontSize: 'var(--text-md)', lineHeight: 1.6 },
  actions: { display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '16px' },
  btn: button,
  dangerBtn: { background: 'var(--danger-bg)', borderColor: 'var(--danger-border)', color: 'var(--danger-text)' },
  warning: { color: 'var(--warn-text)' },
}
