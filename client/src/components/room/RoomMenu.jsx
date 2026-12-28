import { INTERVIEW_TYPES } from '../../data/roomOptions'
import { closePopover } from '../../utils/popover'
import Icon from './Icon'
import Popover from './Popover'

// Everything that is not needed all the time. `groups` holds rows of [command id, label,
// hint], and `onRun` runs the command, so this menu and the palette do the same things.
export default function RoomMenu({ groups, interviewType, onType, onRun }) {
  return (
    <Popover
      id="room-menu"
      label="Room menu"
      width={270}
      className="button button-icon"
      aria-label="Room menu"
      title="Room menu"
      trigger={<Icon name="more" />}
    >
      <label className="menu-field">
        <span>Interview type</span>
        <select aria-label="Interview type" value={interviewType} onChange={(e) => onType(e.target.value)}>
          {Object.entries(INTERVIEW_TYPES).map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      {groups.map((rows) => rows.filter(Boolean)).filter((rows) => rows.length).map((rows) => (
        <div key={rows[0][0]} className="menu-group">
          {rows.map(([id, label, hint]) => (
            <button
              key={id}
              className="menu-item"
              data-danger={id === 'end' || undefined}
              onClick={() => {
                closePopover('room-menu')
                onRun(id)
              }}
            >
              {label}{hint && <kbd aria-hidden="true">{hint}</kbd>}
            </button>
          ))}
        </div>
      ))}
    </Popover>
  )
}
