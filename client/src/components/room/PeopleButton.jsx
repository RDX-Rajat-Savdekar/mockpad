import { ROLES } from '../../data/roomOptions'

export function RoleName({ role }) {
  return <span className="role-name" data-role={role}>{ROLES[role]?.label.toLowerCase() ?? role}</span>
}

// A count that opens the full list of people. The browser closes it on Escape or a click elsewhere.
export default function PeopleButton({ id, people, className, children }) {
  return (
    <>
      <button className={className} popoverTarget={id} title="See everyone in the room">{children}</button>
      <div id={id} popover="auto" className="people-popover" role="group" aria-label="People in the room">
        <ul>
          {people.map((p, i) => (
            <li key={p.name + i}>
              <span className="peer-dot" style={{ background: p.color }} />
              <span className="people-name">{p.name}{p.isMe && ' (you)'}</span>
              <RoleName role={p.role} />
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}
