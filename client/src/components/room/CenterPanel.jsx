import Tabs from '../Tabs'
import Icon from './Icon'
import PanelStack from './PanelStack'

export default function CenterPanel({ panels, room, layout, opened }) {
  const tabs = panels.map((panel) => ({ ...panel, label: panel.tabLabel?.(room) ?? panel.label }))
  const { ownsRun } = panels.find((panel) => panel.id === layout.editorTab)
  return (
    <main className="pane">
      <Tabs label="Editor tabs" tabs={tabs} active={layout.editorTab} onSelect={layout.show}>
        {!ownsRun && <div className="run-actions">
          <button className="button" onClick={room.reset} title="Clear the editor for everyone">Reset</button>
          <button className="button button-danger" onClick={room.stop} disabled={!room.isRunning} title="Stop the run">
            <Icon name="stop" size={12} />Stop
          </button>
          <button
            className={`button button-run ${room.isRunning ? 'run-pulse' : ''}`}
            onClick={room.run}
            disabled={room.isRunning}
            title={`Run the code (${room.shortcut('run')})`}
          >
            <Icon name="play" size={12} />{room.isRunning ? 'Running…' : 'Run'}
          </button>
        </div>}
      </Tabs>
      <PanelStack panels={panels} active={layout.editorTab} room={room} opened={opened} onUse={layout.keep} />
    </main>
  )
}
