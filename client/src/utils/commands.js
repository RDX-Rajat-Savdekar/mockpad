import { INTERVIEW_TYPES, LANGUAGES, ROLES } from '../data/roomOptions.js'
import { TIMER_MINUTES } from './timer.js'

const SHORTCUTS = {
  palette: { key: 'p', shift: true },
  run: { key: 'enter' },
  'toggle-side': { key: 'b' },
  'toggle-bottom': { key: 'j' },
}

// Only the platform's own modifier counts: on a Mac, Ctrl+B and Ctrl+J move the cursor.
export function matchShortcut(event, isMac) {
  if (event.altKey || (isMac ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey)) return null
  const key = event.key?.toLowerCase()
  return Object.keys(SHORTCUTS).find((id) => (
    SHORTCUTS[id].key === key && Boolean(SHORTCUTS[id].shift) === event.shiftKey
  )) ?? null
}

export function shortcutLabel(id, isMac) {
  const shortcut = SHORTCUTS[id]
  if (!shortcut) return ''
  const enter = shortcut.key === 'enter'
  if (isMac) return `${shortcut.shift ? '⇧' : ''}⌘${enter ? '↩' : shortcut.key.toUpperCase()}`
  return `Ctrl+${shortcut.shift ? 'Shift+' : ''}${enter ? 'Enter' : shortcut.key.toUpperCase()}`
}

const others = (options, current) => Object.keys(options).filter((id) => id !== current)

// Everything the palette offers right now, which must never be more than the room's own
// buttons give this role. `ownsRun` means the open tab runs its own code. `panels` are the
// ones this role can open.
export function buildCommands({
  panels,
  role, language, interviewType, hasQuestion, isRunning, timerRunning, sideOpen, bottomOpen,
  ownsRun, canStartAi,
}) {
  const isInterviewer = role === 'interviewer'
  return [
    !ownsRun && !isRunning && { id: 'run', label: 'Run code' },
    !ownsRun && isRunning && { id: 'stop', label: 'Stop the run' },
    isInterviewer && {
      id: 'choose-question',
      label: hasQuestion ? 'Change question' : 'Choose a question',
      keywords: 'choose pick problem',
    },
    isInterviewer && canStartAi && { id: 'start-ai', label: 'Start an AI coding project', keywords: 'round assistant files tests' },
    ...panels.map(({ id, label, keywords }) => ({
      id: `show:${id}`, label: `Go to ${label.toLowerCase()}`, keywords: `show open tab switch ${keywords ?? ''}`,
    })),
    { id: 'toggle-side', label: sideOpen ? 'Hide side panel' : 'Show side panel', keywords: 'toggle sidebar' },
    !ownsRun && { id: 'toggle-bottom', label: bottomOpen ? 'Hide bottom panel' : 'Show bottom panel', keywords: 'toggle output' },
    timerRunning
      ? { id: 'timer-pause', label: 'Pause timer', keywords: 'stop clock' }
      : { id: 'timer-start', label: 'Start timer', keywords: 'clock' },
    { id: 'timer-reset', label: 'Reset timer', keywords: 'clock' },
    ...TIMER_MINUTES.map((minutes) => ({ id: `timer-length:${minutes}`, label: `Set timer to ${minutes} minutes`, keywords: 'length countdown' })),
    { id: 'timer-length:up', label: 'Use timer as a stopwatch', keywords: 'length count up' },
    { id: 'timer-custom', label: 'Set a custom timer length', keywords: 'minutes seconds countdown' },
    { id: 'copy-link', label: 'Copy room link', keywords: 'share invite url' },
    ...(ownsRun ? [] : others(LANGUAGES, language)).map((id) => ({
      id: `language:${id}`, label: `Change language to ${LANGUAGES[id].label}`, keywords: id,
    })),
    { id: 'people', label: 'Show people in the room', keywords: 'who roles participants' },
    ...others(ROLES, role).map((id) => ({
      id: `role:${id}`, label: `Change my role to ${ROLES[id].label.toLowerCase()}`,
    })),
    { id: 'swap-roles', label: 'Swap interviewer and interviewee', keywords: 'roles' },
    ...others(INTERVIEW_TYPES, interviewType).map((id) => ({
      id: `type:${id}`, label: `Change interview type to ${INTERVIEW_TYPES[id].label}`,
    })),
    !ownsRun && { id: 'reset-editor', label: 'Reset editor', keywords: 'clear code' },
    { id: 'voice', label: 'Open voice interviewer', keywords: 'ai call speak talk bubble' },
    { id: 'save-copy', label: 'Save a copy to History', keywords: 'keep download session' },
    { id: 'summary', label: 'Open summary', keywords: 'export download markdown' },
    { id: 'tips', label: 'Open interview tips', keywords: 'advice before start' },
    { id: 'help', label: 'Open help', keywords: 'features shortcuts' },
    isInterviewer && { id: 'end', label: 'End interview', keywords: 'close delete room' },
  ].filter(Boolean)
}

// Letters in order. Runs of neighbours and word starts score higher; 0 means no match.
function scoreWord(word, text) {
  const at = text.indexOf(word)
  if (at !== -1) {
    const starts = at === 0 || text[at - 1] === ' '
    const whole = starts && [' ', undefined].includes(text[at + word.length])
    return 100 + (starts ? 50 : 0) + (whole ? 20 : 0) - Math.min(at, 40)
  }
  let score = 1
  let from = 0
  let previous = -2
  for (const letter of word) {
    const found = text.indexOf(letter, from)
    if (found === -1) return 0
    if (found === previous + 1) score += 3
    if (found === 0 || text[found - 1] === ' ') score += 5
    previous = found
    from = found + 1
  }
  return score
}

export function filterCommands(commands, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return commands
  return commands
    .map((command) => {
      const label = command.label.toLowerCase()
      const keywords = (command.keywords ?? '').toLowerCase()
      let total = 0
      for (const word of words) {
        // Keywords only count as whole pieces, or almost anything would match them.
        const score = Math.max(scoreWord(word, label), keywords.includes(word) ? 60 : 0)
        if (!score) return null
        total += score
      }
      return { command, total }
    })
    .filter(Boolean)
    .sort((a, b) => b.total - a.total)
    .map(({ command }) => command)
}
