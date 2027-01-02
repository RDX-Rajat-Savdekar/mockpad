import { readJson, writeJson } from './browserStore.js'

// How an interview looks and behaves. `mode` is how the interviewer acts, which is settled when
// the call begins. What is on the screen can be changed at any time.
const KEY = 'mockpad-interview-settings'

export const TRANSCRIPTS = [['chat', 'Side chat'], ['captions', 'Live captions'], ['hidden', 'Hidden until you pause']]
export const BOARDS = [['beside', 'Beside your work'], ['under', 'Under your work'], ['float', 'Floating note'], ['chat', 'In the conversation']]
export const VOICES = [['brass', 'Professional, man'], ['cymbal', 'Professional, woman'], ['album', 'Pleasant, woman'], ['pen', 'Relaxed, man']]
export const HELPER_VOICES = [['blanket', 'Gentle, woman'], ['poppy', 'Warm, woman'], ['garden', 'Gentle, man'], ['marina', 'Friendly, woman']]
export const WAITS = [[400, 'Short'], [600, 'Normal'], [1000, 'Long, for thinking pauses']]
export const SWITCHES = [
  ['cues', 'Cue for each step'],
  ['autoDraw', 'Draw by itself'],
  ['liveNotes', 'Interviewer’s notes live'],
  ['banner', 'Current question at the top'],
  ['hops', 'Hopping bubble'],
]

const GUIDED = { mode: 'guided', transcript: 'chat', board: 'beside', cues: true, autoDraw: true, liveNotes: true, banner: false, hops: false, patience: 600 }

export const MODES = [
  { id: 'guided', label: 'Guided practice', about: 'A short cue for each step, with the conversation and the interviewer’s notes beside your work. Start here.', set: GUIDED },
  { id: 'real', label: 'Real interview', about: 'No cues, transcript, pictures or notes until you pause. Fewer hints and harder follow-ups.', set: { ...GUIDED, mode: 'real', transcript: 'hidden', cues: false, autoDraw: false, liveNotes: false } },
]

export const DEFAULT_SETTINGS = { ...GUIDED, voice: 'brass', helperVoice: 'blanket' }

const CHOICES = { mode: MODES.map(({ id }) => [id]), transcript: TRANSCRIPTS, board: BOARDS, voice: VOICES, helperVoice: HELPER_VOICES, patience: WAITS }

// Anything unknown, such as from an older version, falls back to the default.
export function cleanSettings(saved) {
  // Before modes, the quiet view was what made it a real interview.
  if (saved && !saved.mode && saved.transcript === 'hidden' && saved.liveNotes === false) saved = { ...saved, mode: 'real', cues: false }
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
