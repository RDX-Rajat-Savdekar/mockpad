// What a round needs before its room opens. Kept apart from the guides and scorecards
// so the homepage stays small. Adding a round means a line here and a scorecard.
//
// `roomType` is one of the interview types rooms already store, because tabs opened
// before rounds existed share the same rooms. `minutes` matches the end of the guide.
// `tools` decides which panels the room shows.
export const ROUND_LIST = [
  { id: 'algorithms', label: 'Algorithms', minutes: 45, roomType: 'leetcode', questionType: 'dsa', guide: 'algorithms', firstTab: 'code', tools: ['code'], ai: false, about: 'Solve a coding problem and test it' },
  { id: 'debugging', label: 'Debugging', minutes: 50, roomType: 'leetcode', questionType: 'debug', guide: 'debugging', firstTab: 'code', tools: ['code'], ai: false, about: 'Find the cause of a failure and fix it' },
  { id: 'low-level-design', label: 'Low-level design', minutes: 45, roomType: 'system-design', questionType: 'lld', guide: 'lowLevelDesign', firstTab: 'code', tools: ['code', 'whiteboard', 'requirements'], ai: false, about: 'Design classes, then write the core' },
  { id: 'system-design', label: 'System design', minutes: 45, roomType: 'system-design', questionType: 'hld', guide: 'systemDesign', firstTab: 'whiteboard', tools: ['whiteboard', 'shapes', 'requirements', 'code'], ai: false, about: 'Opens on the whiteboard, with shared requirements' },
  { id: 'behavioral', label: 'Behavioral', minutes: 45, roomType: 'behavioral', questionType: 'behavioral', guide: 'behavioral', firstTab: 'stories', tools: ['stories'], ai: false, about: 'Tell your own stories and answer follow-ups' },
  { id: 'ai-closed', label: 'AI coding, closed', minutes: 60, roomType: 'general', questionType: 'ai-assisted', guide: 'aiAssisted', firstTab: 'code', tools: ['code', 'ai'], ai: true, about: 'Fix and extend an existing project with AI' },
  { id: 'ai-open', label: 'AI coding, open', minutes: 75, roomType: 'general', questionType: 'takehome', guide: 'openBuild', firstTab: 'code', tools: ['code', 'ai'], ai: true, about: 'Build from a loose brief with AI' },
]

export function roundPath(roomId, round) {
  return `/room/${roomId}?lang=python&type=${round.roomType}&round=${round.id}`
}
