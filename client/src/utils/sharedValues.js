// Anyone in a room can write any value to its shared document, so values are checked
// here before they are shown. A wrong value must not break the page for everyone.

export const ROLES = ['interviewer', 'interviewee', 'viewer']

export const asText = (value, fallback = '') => (typeof value === 'string' ? value : fallback)

// Only plain hex: a url() here would make every browser in the room fetch it.
export const asColor = (value) => (/^#[0-9a-f]{6}$/i.test(value) ? value : '#888888')

export const asRole = (value) => (ROLES.includes(value) ? value : 'viewer')

export const asRoles = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {})

export function asNote(value) {
  if (!value || typeof value !== 'object') return null
  return { name: asText(value.name, 'Anonymous'), role: asRole(value.role), text: asText(value.text) }
}

// Picks a role for someone who has none in this room. `presentIds` are the people
// connected now. `myOldId` is the ID this browser had if it was last the interviewer
// here, so reopening the link in a new tab keeps the role.
//
// The interviewer sees the answers, so their role is never handed to a newcomer just
// because they stepped away.
export function claimRole(saved, presentIds, myOldId) {
  const holders = (role) => Object.keys(saved).filter((id) => saved[id] === role)
  const interviewers = holders('interviewer')
  if (!interviewers.length) return 'interviewer'
  if (interviewers.includes(myOldId) && !interviewers.some((id) => presentIds.has(id))) return 'interviewer'
  return holders('interviewee').some((id) => presentIds.has(id)) ? 'viewer' : 'interviewee'
}

// The roles after `id` claims one. Always holds an entry for `id`, because people claim
// again whenever theirs is missing.
export function withClaim(saved, id, presentIds, myOldId) {
  const role = claimRole(saved, presentIds, myOldId)
  const roles = { ...saved }
  if (role === 'interviewer') delete roles[myOldId]
  return { ...roles, [id]: role }
}
