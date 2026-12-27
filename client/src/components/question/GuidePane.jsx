import { useState } from 'react'
import { useOthersScorecards } from '../../hooks/useOthersScorecards'
import Requirements from '../rounds/Requirements'
import Scorecard from '../rounds/Scorecard'
import SharedScorecards from '../rounds/SharedScorecards'
import InterviewerGuide from './InterviewerGuide'
import PaneTabs from './PaneTabs'

// The tabs beside Notes. The round and the person's role decide which there are.
export default function GuidePane({ sharedMap, myRole, interviewType, round, roomId, userId, userName, children }) {
  const [picked, setPicked] = useState(null)
  const [seen, setSeen] = useState(null) // the feedback this person has opened
  const feedback = useOthersScorecards(sharedMap, userId)

  const tabs = [
    ...(myRole === 'interviewer' ? ['Guide', 'Scorecard'] : []),
    ...(round.tools.includes('requirements') ? ['Requirements'] : []),
    ...(feedback.length ? ['Feedback'] : []),
    'Notes',
  ]
  // Feedback arriving must not take over from what the person is typing.
  const tab = tabs.includes(picked) ? picked : tabs.find((name) => name !== 'Feedback')
  if (tab === 'Feedback' && seen !== feedback) setSeen(feedback)

  return (
    <>
      {tabs.length > 1 && (
        <PaneTabs tabs={tabs} active={tab} onSelect={setPicked}>
          <span role="status" style={{ fontSize: '11px', color: '#8fd88f' }}>
            {feedback.length > 0 && seen !== feedback && 'New'}
          </span>
        </PaneTabs>
      )}
      {tab === 'Guide' && <InterviewerGuide sharedMap={sharedMap} interviewType={interviewType} />}
      {tab === 'Scorecard' && (
        <Scorecard key={round.id} sharedMap={sharedMap} round={round} roomId={roomId} userId={userId} userName={userName} />
      )}
      {tab === 'Requirements' && <Requirements doc={sharedMap.doc} readOnly={myRole === 'viewer'} />}
      {tab === 'Feedback' && <SharedScorecards cards={feedback} />}
      {/* Notes stays mounted so a tab change never drops an unsent edit. */}
      <div style={{ flex: 1, minHeight: 0, display: tab === 'Notes' ? 'block' : 'none' }}>{children}</div>
    </>
  )
}
