import Tabs from '../Tabs'
import Icon from './Icon'
import PanelStack from './PanelStack'

// Folded away, its tabs stay on screen and open it again.
export default function BottomPanel({ panels, room, layout }) {
  const { bottomOpen, bottomTab, isPhone } = layout
  return (
    <section className="pane" aria-label="Bottom panel">
      <Tabs label="Bottom panel" className="tab-row-small" tabs={panels} active={bottomTab} onSelect={layout.show}>
        <button
          className="fold-button"
          aria-expanded={bottomOpen}
          onClick={layout.toggleBottom}
          title={`${bottomOpen ? 'Hide' : 'Show'} the bottom panel (${room.shortcut('toggle-bottom')})`}
        >
          {bottomOpen ? 'Hide' : 'Show'}<Icon name={bottomOpen ? 'down' : 'up'} size={14} />
        </button>
      </Tabs>
      <div className="pane" inert={!isPhone && !bottomOpen}>
        <PanelStack panels={panels} active={bottomTab} room={room} onUse={layout.keep} />
      </div>
    </section>
  )
}
