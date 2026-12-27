// The contents behind a row of tabs. Hidden ones stay mounted. `onUse` runs when someone
// starts working in a panel.
export default function PanelStack({ panels, active, room, opened, onUse }) {
  return panels.filter((panel) => !panel.lazy || opened.includes(panel.id)).map((panel) => (
    <div
      key={panel.id}
      id={`panel-${panel.id}`}
      className="pane-body"
      role="tabpanel"
      aria-label={panel.label}
      hidden={panel.id !== active}
      onFocus={() => onUse(panel.id)}
    >
      {panel.render(room)}
    </div>
  ))
}
