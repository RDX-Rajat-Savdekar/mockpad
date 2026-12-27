// Where this person's panels are. This is personal, so it stays in browser storage
// and never goes into the shared document.

export const SIDE_MIN = 240
export const CENTER_MIN = 320
export const BOTTOM_MIN = 90
export const BOTTOM_CLOSED = 31

const SIDE_TABS = ['guide', 'notes', 'resources']
const EDITOR_TABS = ['code', 'whiteboard']
const PHONE_VIEWS = ['question', ...SIDE_TABS, ...EDITOR_TABS, 'output']

function readObject(raw) {
  try {
    const value = JSON.parse(raw)
    return value && typeof value === 'object' ? value : {}
  } catch {
    return {}
  }
}

function clamp(value, min, max, fallback) {
  return Number.isFinite(value) ? Math.round(Math.min(max, Math.max(min, value))) : fallback
}

// Pixels, except `question`, which is a percentage of the side panel.
export function parseSizes(raw, windowWidth = 1280) {
  const saved = readObject(raw)
  return {
    side: clamp(saved.side, SIDE_MIN, 900, clamp(windowWidth * 0.27, 280, 400)),
    bottom: clamp(saved.bottom, BOTTOM_MIN, 900, 200),
    question: clamp(saved.question, 15, 85, 48),
  }
}

// null means the person has not chosen, so the interview type decides.
export function parseView(raw) {
  const saved = readObject(raw)
  const oneOf = (list, value, fallback) => (list.includes(value) ? value : fallback)
  return {
    sideOpen: typeof saved.sideOpen === 'boolean' ? saved.sideOpen : true,
    bottomOpen: typeof saved.bottomOpen === 'boolean' ? saved.bottomOpen : null,
    sideTab: oneOf(SIDE_TABS, saved.sideTab, 'guide'),
    editorTab: oneOf(EDITOR_TABS, saved.editorTab, null),
    phoneView: oneOf(PHONE_VIEWS, saved.phoneView, 'question'),
  }
}

// The guide is only for the interviewer. Someone else's saved choice of it shows notes instead.
export function visibleSideTab(sideTab, role) {
  return sideTab === 'guide' && role !== 'interviewer' ? 'notes' : sideTab
}

// A system design round starts on the whiteboard, with the output panel folded away.
export function defaultsForType(interviewType) {
  const drawing = interviewType === 'system-design'
  return { editorTab: drawing ? 'whiteboard' : 'code', bottomOpen: !drawing }
}
