import Icon from './Icon'
import PanelStack from './PanelStack'

// Shows the panel chosen in the icon bar. In an AI round some of them are drawn by the
// project, inside the element given to `setAiContainer`.
export default function SidePanel({ panels, room, layout }) {
  const { aiSide, setAiContainer } = room
  const active = panels.find((panel) => panel.id === layout.sideTab)
  const own = aiSide ? panels.filter((panel) => !panel.project) : panels

  return (
    // Inert while folded away, so Tab does not walk through controls nobody can see.
    <aside className="side-panel pane" aria-label="Side panel" inert={!layout.isPhone && !layout.sideOpen}>
      <div className="pane-header">
        <h2>{active.label}</h2>
        {active.isPrivate && <span className="private-note">Only you see this</span>}
        <div className="grow" />
        {active.actions?.(room)}
        <button className="icon-button fold-side" onClick={layout.toggleSide} aria-label="Hide side panel" title={`Hide side panel (${room.shortcut('toggle-side')})`}>
          <Icon name="close" size={14} />
        </button>
      </div>
      {aiSide && <div ref={setAiContainer} className="pane-body" hidden={!active.project} onFocus={() => layout.keep(active.id)} />}
      <PanelStack panels={own} active={active.id} room={room} onUse={layout.keep} role="region" />
    </aside>
  )
}
