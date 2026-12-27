// Where this person's panels are. This is personal, so it stays in browser storage
// and never goes into the shared document.

export const SIDE_MIN = 240
export const CENTER_MIN = 320
export const BOTTOM_MIN = 90
export const BOTTOM_CLOSED = 31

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
    bottom: clamp(saved.bottom, BOTTOM_MIN, 900, 180),
    question: clamp(saved.question, 15, 85, 48),
  }
}

// null means the person has not chosen, so the room decides. Ids are checked when used,
// because which panels exist depends on the person's role.
export function parseView(raw) {
  const saved = readObject(raw)
  const flag = (value) => (typeof value === 'boolean' ? value : null)
  const id = (value) => (typeof value === 'string' ? value : null)
  return {
    sideOpen: flag(saved.sideOpen) ?? true,
    bottomOpen: flag(saved.bottomOpen),
    sideTab: id(saved.sideTab),
    editorTab: id(saved.editorTab),
    bottomTab: id(saved.bottomTab),
    phoneView: id(saved.phoneView),
  }
}

// Panels without `roles` are for everyone, and ones without `when` are always there.
// What only one role may see must never reach anyone else.
export function panelsFor(panels, role, state) {
  return panels.filter((panel) => (!panel.roles || panel.roles.includes(role)) && (!panel.when || panel.when(state)))
}

// The chosen panel, or the first one when it was never chosen or this person has no such panel.
export function activePanel(panels, id, first = panels.find((panel) => !panel.quiet).id) {
  return panels.some((panel) => panel.id === id) ? id : first
}

// The tab a round opens on, for people who have not chosen one.
export function tabForRound(tabs, { firstTab }) {
  return (tabs.find((tab) => (tab.opensFor ?? tab.id) === firstTab) ?? tabs[0]).id
}

// Only a round that starts in the code has output to look at. Running code opens it anyway.
export function bottomOpenForRound({ firstTab }) {
  return firstTab === 'code'
}
