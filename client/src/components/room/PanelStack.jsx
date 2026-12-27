// The contents behind a row of tabs. Hidden ones stay mounted.
export default function PanelStack({ panels, active, room, opened }) {
  return panels.filter((panel) => !panel.lazy || opened.includes(panel.id)).map((panel) => (
    <div
      key={panel.id}
      id={`panel-${panel.id}`}
      className="pane-body"
      role="tabpanel"
      aria-label={panel.label}
      hidden={panel.id !== active}
    >
      {panel.render(room)}
    </div>
  ))
}
