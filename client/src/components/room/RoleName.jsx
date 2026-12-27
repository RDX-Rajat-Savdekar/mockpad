import { ROLES } from '../../data/roomOptions'

export default function RoleName({ role }) {
  return <span className="role-name" data-role={role}>{ROLES[role]?.label.toLowerCase() ?? role}</span>
}
