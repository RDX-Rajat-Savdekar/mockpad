import { readJson, writeJson } from './browserStore.js'
import { cleanText, isObject } from './clean.js'

const KEY = 'mockpad-stories'
const VERSION = 1
const MAX_STORIES = 200
export const MAX_FILE_BYTES = 2_000_000
export const MAX_FIELD = 4000
export const MAX_TITLE = 120

export const STORY_TAGS = ['ownership', 'ambiguity', 'conflict', 'growth', 'scope']

export const STORY_FIELDS = [
  { id: 'situation', label: 'Situation', hint: 'Two sentences on what was going on' },
  { id: 'part', label: 'My part', hint: 'What you were responsible for' },
  { id: 'actions', label: 'Actions', hint: 'What you did, and why. Say “I”, not “we”' },
  { id: 'result', label: 'Result', hint: 'What changed, with a number if you have one' },
  { id: 'learned', label: 'What I learned', hint: 'What you do differently now' },
]

export const emptyStory = () => ({
  id: crypto.randomUUID(), title: '', situation: '', part: '', actions: '', result: '', learned: '', tags: [], updatedAt: 0,
})

// Copies known fields by name, so anything else in a file is dropped. Null if unusable.
export function cleanStory(value) {
  if (!isObject(value)) return null
  const story = {
    id: /^[\w-]{1,64}$/.test(value.id) ? String(value.id) : crypto.randomUUID(),
    title: cleanText(value.title, MAX_TITLE).trim(),
    tags: STORY_TAGS.filter((tag) => Array.isArray(value.tags) && value.tags.includes(tag)),
    updatedAt: Number.isFinite(value.updatedAt) ? value.updatedAt : 0,
  }
  for (const { id } of STORY_FIELDS) story[id] = cleanText(value[id], MAX_FIELD)
  if (!story.title && !STORY_FIELDS.some(({ id }) => story[id].trim())) return null
  story.title ||= 'Untitled story'
  return story
}

export function loadStories() {
  const { value, damaged } = readJson(KEY)
  if (damaged || (value !== null && !Array.isArray(value))) return { stories: [], damaged: true }
  return { stories: (value ?? []).map(cleanStory).filter(Boolean), damaged: false }
}

// Reads again before writing, so a second tab's stories are not lost.
function update(change) {
  const { stories, damaged } = loadStories()
  if (damaged) {
    // Keeps what is there, in case it can be repaired by hand.
    try {
      localStorage.setItem(`${KEY}-damaged`, localStorage.getItem(KEY))
    } catch {
      return 'full'
    }
  }
  return writeJson(KEY, change(stories))
}

export function saveStory(story) {
  return update((stories) => {
    const saved = { ...cleanStory(story), updatedAt: Date.now() }
    const exists = stories.some(({ id }) => id === saved.id)
    return exists ? stories.map((other) => (other.id === saved.id ? saved : other)) : [saved, ...stories]
  })
}

export function deleteStory(id) {
  return update((stories) => stories.filter((story) => story.id !== id))
}

export function exportStories(stories) {
  return JSON.stringify({ app: 'mockpad', kind: 'stories', version: VERSION, stories }, null, 2)
}

const sameContent = (a, b) => a.title === b.title && STORY_FIELDS.every(({ id }) => a[id] === b[id]) && String(a.tags) === String(b.tags)

// Adds the stories in a file to the saved ones and never replaces any.
// Returns { error } or { added, already, skipped }.
export function importStories(text) {
  if (text.length > MAX_FILE_BYTES) return { error: 'That file is too large to be a MockPad story file.' }
  let file
  try {
    file = JSON.parse(text)
  } catch {
    return { error: 'That file is damaged or is not a MockPad story file. Nothing was changed.' }
  }
  if (!isObject(file) || file.app !== 'mockpad' || file.kind !== 'stories' || !Array.isArray(file.stories)) {
    return { error: 'That is not a MockPad story file. Nothing was changed.' }
  }
  if (file.version !== VERSION) {
    return { error: 'That file was made by a newer MockPad. Reload this page, then import it again.' }
  }

  const found = file.stories.slice(0, MAX_STORIES).map(cleanStory)
  const result = { added: 0, already: 0, skipped: file.stories.length - found.filter(Boolean).length }
  const problem = update((stories) => {
    const all = [...stories]
    for (const story of found) {
      if (!story) continue
      if (all.some((other) => sameContent(other, story))) {
        result.already += 1
      } else if (all.length >= MAX_STORIES) {
        result.skipped += 1
      } else {
        // The same story edited in two places: keep both.
        const taken = all.some(({ id }) => id === story.id)
        all.push(taken ? { ...story, id: crypto.randomUUID() } : story)
        result.added += 1
      }
    }
    return all
  })
  return problem ? { problem } : result
}
