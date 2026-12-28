import { ROLES } from '../../data/roomOptions'
import { closePopover } from '../../utils/popover'
import Icon from './Icon'
import Popover from './Popover'
import RoleName from './RoleName'

const MAX_NAMES = 2
const ROLE_ORDER = ['interviewer', 'interviewee']

// The people in the interview come first, so viewers are the ones folded into the count.
function rank({ role }) {
  const at = ROLE_ORDER.indexOf(role)
  return at === -1 ? ROLE_ORDER.length : at
}

// Who is here, and what each of them is.
export default function PeopleMenu({ people, role, onRole, onSwap }) {
  const sorted = [...people].sort((a, b) => rank(a) - rank(b))
  const more = sorted.length - MAX_NAMES

  return (
    <Popover
      id="people-menu"
      label="People in the room"
      width={300}
      className="peers"
      title="People and roles"
      trigger={(
        <>
          {sorted.slice(0, MAX_NAMES).map((p, i) => (
            <span key={p.name + i} className="peer-chip">
              <span className="peer-dot" style={{ background: p.color }} />
              <span className="peer-name">{p.isMe ? 'You' : p.name}</span>
              <RoleName role={p.role} />
            </span>
          ))}
          {more > 0 && <span className="peer-more">+{more}</span>}
          <Icon name="down" size={12} />
        </>
      )}
    >
      <ul className="people-list">
        {sorted.map((p, i) => (
          <li key={p.name + i}>
            <span className="peer-dot" style={{ background: p.color }} />
            <span className="people-name">{p.name}{p.isMe && ' (you)'}</span>
            <RoleName role={p.role} />
          </li>
        ))}
      </ul>
      <hr />
      <label className="menu-field">
        <span>Your role</span>
        <select aria-label="Your role" value={role} onChange={(e) => onRole(e.target.value)}>
          {Object.entries(ROLES).map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <button
        className="menu-item"
        title="Swap interviewer and interviewee"
        onClick={() => {
          closePopover('people-menu')
          onSwap()
        }}
      >
        Swap roles
      </button>
    </Popover>
  )
}
