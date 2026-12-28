// The contents behind a row of tabs, or a bar of buttons. Hidden ones stay mounted. `onUse` runs when someone
// starts working in a panel.
export default function PanelStack({ panels, active, room, opened, onUse, role = 'tabpanel' }) {
  return panels.filter((panel) => !panel.lazy || opened.includes(panel.id)).map((panel) => (
    <div
      key={panel.id}
      id={`panel-${panel.id}`}
      className="pane-body"
      role={role}
      aria-label={panel.label}
      hidden={panel.id !== active}
      onFocus={() => onUse(panel.id)}
    >
      {panel.render(room)}
    </div>
  ))
}
