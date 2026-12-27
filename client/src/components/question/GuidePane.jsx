import { useState } from 'react'
import InterviewerGuide from './InterviewerGuide'
import PaneTabs from './PaneTabs'

// Puts the guide in a tab beside Notes. Everything about its content is in InterviewerGuide.
export default function GuidePane({ sharedMap, myRole, interviewType, children }) {
  const [tab, setTab] = useState('Guide')
  const isInterviewer = myRole === 'interviewer'
  const showGuide = isInterviewer && tab === 'Guide'

  return (
    <>
      {isInterviewer && (
        <PaneTabs tabs={['Guide', 'Notes']} active={tab} onSelect={setTab}>
          {showGuide && <span style={{ fontSize: '11px', color: '#aaa' }}>Only you see this</span>}
        </PaneTabs>
      )}
      {showGuide && <InterviewerGuide sharedMap={sharedMap} interviewType={interviewType} />}
      {/* Notes stays mounted so a tab change never drops an unsent edit. */}
      <div style={{ flex: 1, minHeight: 0, display: showGuide ? 'none' : 'block' }}>{children}</div>
    </>
  )
}
