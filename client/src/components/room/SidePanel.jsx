import { Group, Panel, Separator } from 'react-resizable-panels'
import QuestionPane from '../question/QuestionPane'
import Tabs from '../Tabs'
import PanelStack from './PanelStack'

const CLIP = { overflow: 'hidden' }

// The question is always on top, or in an AI round the project's task, assistant and notes.
// Everything else shares the tabs below it.
export default function SidePanel({ panels, room, layout }) {
  const { isPhone, sideTab, startSizes } = layout
  const { aiRound, aiSide, setAiContainer } = room
  const minSize = isPhone ? 0 : 100

  return (
    // Inert while folded away, so Tab does not walk through controls nobody can see.
    <aside className="side-panel" aria-label="Side panel" inert={!isPhone && !layout.sideOpen}>
      <Group orientation="vertical" id="side-group" disabled={isPhone} onLayoutChanged={layout.onQuestionLayout}>
        <Panel id="question-panel" defaultSize={`${startSizes[layout.split]}%`} panelRef={layout.questionRef} minSize={minSize} style={CLIP}>
          {aiSide
            ? <div ref={setAiContainer} className="pane" />
            : <QuestionPane waitsForProject={aiRound} sharedMap={room.sharedMap} isInterviewer={room.isInterviewer} onBrowse={room.chooseQuestion} />}
        </Panel>
        <Separator id="question-divider" className="divider-row" aria-label="Resize question" />
        <Panel id="lower-panel" defaultSize={`${100 - startSizes[layout.split]}%`} minSize={minSize} style={CLIP}>
          <div className="pane">
            <Tabs label="Side panel sections" tabs={panels} active={sideTab} onSelect={layout.show} />
            <PanelStack panels={panels} active={sideTab} room={room} onUse={layout.keep} />
          </div>
        </Panel>
      </Group>
    </aside>
  )
}
