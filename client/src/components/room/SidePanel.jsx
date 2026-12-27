import { Group, Panel, Separator } from 'react-resizable-panels'
import { NotesPanel } from '../Notes'
import ResourcesPanel from '../ResourcesPanel'
import Tabs from '../Tabs'
import InterviewerGuide from '../question/InterviewerGuide'
import QuestionPane from '../question/QuestionPane'

const fill = { overflow: 'hidden' }

export default function SidePanel({ sharedMap, role, interviewType, layout, hidden, onChooseQuestion, onInsertCode }) {
  const isInterviewer = role === 'interviewer'
  const { sideTab } = layout
  const questionShare = layout.startSizes.question
  const tabs = [
    isInterviewer && { id: 'guide', label: 'Guide', controls: 'side-guide' },
    { id: 'notes', label: 'Notes', controls: 'side-notes' },
    { id: 'resources', label: 'Resources', controls: 'side-resources' },
  ].filter(Boolean)

  return (
    // Inert while folded away, so Tab does not walk through controls nobody can see.
    <aside className="side-panel" aria-label="Question and notes" inert={hidden}>
      <Group orientation="vertical" id="side-group" disabled={layout.isPhone} onLayoutChanged={layout.onQuestionLayout}>
        <Panel id="question-panel" defaultSize={`${questionShare}%`} minSize={layout.isPhone ? 0 : 100} style={fill}>
          <QuestionPane sharedMap={sharedMap} isInterviewer={isInterviewer} onBrowse={onChooseQuestion} />
        </Panel>
        <Separator id="side-divider" className="divider-row" aria-label="Resize question" />
        <Panel id="lower-panel" defaultSize={`${100 - questionShare}%`} minSize={layout.isPhone ? 0 : 100} style={fill}>
          <div className="pane">
            <Tabs label="Guide, notes and resources" tabs={tabs} active={sideTab} onSelect={layout.showSection}>
              {sideTab === 'guide' && <span className="pane-hint">Only you see this</span>}
            </Tabs>
            {isInterviewer && sideTab === 'guide' && (
              <div id="side-guide" className="pane-body" role="tabpanel" aria-label="Guide">
                <InterviewerGuide sharedMap={sharedMap} interviewType={interviewType} />
              </div>
            )}
            {/* These stay mounted, so a tab change never drops an unsent edit or a ticked box. */}
            <div id="side-notes" className="pane-body" role="tabpanel" aria-label="Notes" hidden={sideTab !== 'notes'}>
              <NotesPanel sharedMap={sharedMap} myRole={role} />
            </div>
            <div id="side-resources" className="pane-body" role="tabpanel" aria-label="Resources" hidden={sideTab !== 'resources'}>
              <ResourcesPanel interviewType={interviewType} onInsertCode={onInsertCode} />
            </div>
          </div>
        </Panel>
      </Group>
    </aside>
  )
}
