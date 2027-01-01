import { LANGUAGES } from '../../data/roomOptions'
import Tabs from '../Tabs'
import Icon from './Icon'
import PanelStack from './PanelStack'

export default function CenterPanel({ panels, room, layout, opened }) {
  const { editorTab, shownEditor } = layout
  const tabs = shownEditor.map((panel) => ({
    ...panel,
    label: panel.tabLabel?.(room) ?? panel.label,
    onClose: panel.usual === false && shownEditor.length > 1 ? () => layout.closeTab(panel.id) : undefined,
  }))
  const isCode = editorTab === 'code'
  return (
    <main className="pane">
      {/* A single tab says nothing, unless it is the code, which has its buttons here. */}
      {(tabs.length > 1 || isCode) && (
        <Tabs label="Editor tabs" tabs={tabs} active={editorTab} onSelect={layout.show}>
          {isCode && <RunActions room={room} />}
        </Tabs>
      )}
      <PanelStack panels={panels} active={editorTab} room={room} opened={opened} onUse={layout.keep} />
    </main>
  )
}

function RunActions({ room }) {
  return (
    <div className="run-actions">
      <select className="language-select" aria-label="Language" value={room.language} onChange={(e) => room.setLanguage(e.target.value)}>
        {Object.entries(LANGUAGES).map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
      </select>
      {room.isRunning ? (
        <button className="button button-danger button-run" onClick={room.stop} title="Stop the run"><Icon name="stop" size={12} />Stop</button>
      ) : (
        <button className="button button-main button-run" data-click="run_code" onClick={room.run} title={`Run the code (${room.shortcut('run')})`}>
          <Icon name="play" size={12} />Run
        </button>
      )}
    </div>
  )
}
