import { useSharedValue } from '../../hooks/useSharedValue'
import QuestionPrompt from './QuestionPrompt'

// `waitsForProject` is set in an AI round, where a project takes the place of the question.
export default function QuestionPane({ waitsForProject, sharedMap, isInterviewer, onBrowse }) {
  const questionId = useSharedValue(sharedMap, 'questionId')
  if (waitsForProject) {
    return (
      <div className="pane">
        <div className="pane-header"><h2>Task</h2></div>
        <p className="question-empty">The task appears here once {isInterviewer ? 'you start' : 'the interviewer starts'} a project.</p>
      </div>
    )
  }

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
