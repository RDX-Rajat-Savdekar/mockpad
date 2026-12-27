import { useSharedValue } from '../../hooks/useSharedValue'
import QuestionPrompt from './QuestionPrompt'

export default function QuestionPane({ sharedMap, isInterviewer, onBrowse }) {
  const questionId = useSharedValue(sharedMap, 'questionId')
  return (
    <div className="pane">
      <div className="pane-header">
        <h2>Question</h2>
        {isInterviewer && questionId && <button onClick={onBrowse} className="button">Change question</button>}
      </div>
      <QuestionPrompt
        key={questionId}
        sharedMap={sharedMap}
        questionId={questionId}
        isInterviewer={isInterviewer}
        onBrowse={onBrowse}
      />
    </div>
  )
}
