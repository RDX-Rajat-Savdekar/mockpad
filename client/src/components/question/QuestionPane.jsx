import { useState } from 'react'
import { useRevealedFollowUps, useSharedValue } from '../../hooks/useSharedValue'
import PaneTabs from './PaneTabs'
import QuestionPicker from './QuestionPicker'
import QuestionPrompt from './QuestionPrompt'

// Question and Output share one pane. It turns to whichever changed last.
export default function QuestionPane({ sharedMap, yText, myRole, output, children }) {
  const questionId = useSharedValue(sharedMap, 'questionId')
  const revealed = useRevealedFollowUps(sharedMap)
  const [tab, setTab] = useState(questionId || !output ? 'Question' : 'Output')
  const [seen, setSeen] = useState({ questionId, revealed, output })
  const [picking, setPicking] = useState(false)
  const isInterviewer = myRole === 'interviewer'

  if (seen.questionId !== questionId || seen.revealed !== revealed || seen.output !== output) {
    setSeen({ questionId, revealed, output })
    setTab(seen.output !== output ? 'Output' : 'Question')
  }

  return (
    <>
      <PaneTabs tabs={['Question', 'Output']} active={tab} onSelect={setTab}>
        {isInterviewer && questionId && (
          <button onClick={() => setPicking(true)} style={styles.changeBtn}>Change question</button>
        )}
      </PaneTabs>
      {tab === 'Question' ? (
        <QuestionPrompt
          key={questionId}
          sharedMap={sharedMap}
          questionId={questionId}
          isInterviewer={isInterviewer}
          onBrowse={() => setPicking(true)}
        />
      ) : children}
      {isInterviewer && picking && (
        <QuestionPicker sharedMap={sharedMap} yText={yText} onClose={() => setPicking(false)} />
      )}
    </>
  )
}

const styles = {
  changeBtn: {
    background: 'none', border: '1px solid #555', borderRadius: '4px', color: '#bbb', flexShrink: 0,
    fontSize: '11px', fontFamily: 'var(--font)', padding: '2px 8px', cursor: 'pointer',
  },
}
