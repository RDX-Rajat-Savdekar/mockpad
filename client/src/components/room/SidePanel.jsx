import { Group, Panel, Separator } from 'react-resizable-panels'
import QuestionPane from '../question/QuestionPane'
import Tabs from '../Tabs'
import PanelStack from './PanelStack'

const CLIP = { overflow: 'hidden' }

// The question is always on top. Everything else shares the tabs below it.
export default function SidePanel({ panels, room, layout }) {
  const { isPhone, sideTab, startSizes } = layout
  const minSize = isPhone ? 0 : 100
  const hint = panels.find((panel) => panel.id === sideTab)?.hint

  return (
    // Inert while folded away, so Tab does not walk through controls nobody can see.
    <aside className="side-panel" aria-label="Side panel" inert={!isPhone && !layout.sideOpen}>
      <Group orientation="vertical" id="side-group" disabled={isPhone} onLayoutChanged={layout.onQuestionLayout}>
        <Panel id="question-panel" defaultSize={`${startSizes.question}%`} minSize={minSize} style={CLIP}>
          <QuestionPane sharedMap={room.sharedMap} isInterviewer={room.isInterviewer} onBrowse={room.chooseQuestion} />
        </Panel>
        <Separator id="question-divider" className="divider-row" aria-label="Resize question" />
        <Panel id="lower-panel" defaultSize={`${100 - startSizes.question}%`} minSize={minSize} style={CLIP}>
          <div className="pane">
            <Tabs label="Side panel sections" tabs={panels} active={sideTab} onSelect={layout.show}>
              {hint && <span className="pane-hint">{hint}</span>}
            </Tabs>
            <PanelStack panels={panels} active={sideTab} room={room} />
          </div>
        </Panel>
      </Group>
    </aside>
  )
}
