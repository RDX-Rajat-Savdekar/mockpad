import { useSharedValue } from '../../hooks/useSharedValue'
import QuestionPrompt from './QuestionPrompt'

export default function QuestionPane({ room }) {
  const { aiRound, sharedMap, isInterviewer, round, chooseQuestion } = room
  const questionId = useSharedValue(sharedMap, 'questionId')
  if (aiRound) {
    return (
      <div className="empty-state">
        <p>{isInterviewer
          ? 'Choose a project to begin. Its task appears here for everyone.'
          : 'The task appears here once the interviewer starts a project.'}</p>
      </div>
    )
  }
  return (
    <QuestionPrompt
      key={questionId}
      {...{ sharedMap, questionId, isInterviewer }}
      guideId={round.guide}
      onBrowse={chooseQuestion}
    />
  )
}

export function ChangeQuestion({ room }) {
  const questionId = useSharedValue(room.sharedMap, 'questionId')
  if (!room.isInterviewer || !questionId || room.aiRound) return null
  return <button onClick={room.chooseQuestion} className="button">Change question</button>
}
