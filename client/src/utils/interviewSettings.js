import { readJson, writeJson } from './browserStore.js'

// How an interview looks and behaves. The three presets are only starting points: everything
// can be changed one by one, before the interview or during it.
const KEY = 'mockpad-interview-settings'

export const TRANSCRIPTS = [['chat', 'Side chat'], ['captions', 'Live captions'], ['hidden', 'Hidden until you pause']]
export const BOARDS = [['beside', 'Beside your work'], ['under', 'Under your work'], ['float', 'Floating note'], ['chat', 'In the conversation']]
export const VOICES = [['brass', 'Professional, man'], ['cymbal', 'Professional, woman'], ['album', 'Pleasant, woman'], ['pen', 'Relaxed, man']]
export const HELPER_VOICES = [['blanket', 'Gentle, woman'], ['poppy', 'Warm, woman'], ['garden', 'Gentle, man'], ['marina', 'Friendly, woman']]
export const WAITS = [[400, 'Short'], [600, 'Normal'], [1000, 'Long, for thinking pauses']]
export const SWITCHES = [
  ['autoDraw', 'Draw by itself'],
  ['liveNotes', 'Interviewer’s notes live'],
  ['banner', 'Current question at the top'],
  ['hops', 'Hopping bubble'],
]

const RECOMMENDED = { transcript: 'chat', board: 'beside', autoDraw: true, liveNotes: true, banner: false, hops: false, patience: 600 }

export const PRESETS = [
  { id: 'recommended', label: 'Recommended', about: 'Pictures, the conversation and the interviewer’s notes beside your work', set: RECOMMENDED },
  { id: 'real', label: 'Real interview', about: 'No transcript, pictures or notes until you pause', set: { ...RECOMMENDED, transcript: 'hidden', autoDraw: false, liveNotes: false } },
  { id: 'guided', label: 'Guided practice', about: 'The current question stays in view, and you get more time to think', set: { ...RECOMMENDED, banner: true, patience: 1000 } },
]

export const DEFAULT_SETTINGS = { ...RECOMMENDED, voice: 'brass', helperVoice: 'blanket' }

export const presetOf = (settings) => PRESETS.find(({ set }) => Object.entries(set).every(([name, value]) => settings[name] === value))?.id ?? 'custom'

const CHOICES = { transcript: TRANSCRIPTS, board: BOARDS, voice: VOICES, helperVoice: HELPER_VOICES, patience: WAITS }

// Anything unknown, such as from an older version, falls back to the default.
export function cleanSettings(saved) {
  return Object.fromEntries(Object.entries(DEFAULT_SETTINGS).map(([name, value]) => {
    const good = CHOICES[name] ? CHOICES[name].some(([id]) => id === saved?.[name]) : typeof saved?.[name] === typeof value
    return [name, good ? saved[name] : value]
  }))
}

// The tour of the buttons is shown before the first interview in a browser.
const TOUR_KEY = 'mockpad-interview-tour-seen'
export const wantsTour = () => readJson(TOUR_KEY).value !== true
export const tourSeen = () => writeJson(TOUR_KEY, true)

export const loadSettings = () => cleanSettings(readJson(KEY).value)
export const saveSettings = (settings) => writeJson(KEY, settings)
