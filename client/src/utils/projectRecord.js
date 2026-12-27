import { cleanText, isObject } from './clean.js'

// What is kept of an AI coding round: { title, change, files, tests, timeline }. It is made
// by recordProject in components/aicoding/round.js from what everyone in the room can see,
// so the reference solution and the interviewer's notes cannot be in it.
const MAX_FILES = 30
const MAX_FILE = 100_000
const MAX_TESTS = 200
const MAX_EVENTS = 300

const list = (value, max) => (Array.isArray(value) ? value.slice(0, max).filter(isObject) : [])

// Records are read back from storage that someone can edit.
export function cleanProject(value) {
  if (!isObject(value) || !cleanText(value.title, 200)) return null
  return {
    title: cleanText(value.title, 200),
    change: isObject(value.change) ? { title: cleanText(value.change.title, 200), text: cleanText(value.change.text, 5000) } : null,
    files: list(value.files, MAX_FILES).map(({ path, text }) => ({ path: cleanText(path, 200), text: cleanText(text, MAX_FILE) })),
    tests: isObject(value.tests) ? {
      outcome: cleanText(value.tests.outcome, 20),
      results: list(value.tests.results, MAX_TESTS).map(({ id, status }) => ({ id: cleanText(id, 300), status: cleanText(status, 20) })),
    } : null,
    timeline: list(value.timeline, MAX_EVENTS).map(({ at, text }) => ({ at: cleanText(at, 10), text: cleanText(text, 400) })),
  }
}

export function testSummary(tests) {
  if (!tests) return 'The tests were not run.'
  const counted = tests.results.filter((t) => t.status !== 'skipped')
  const passed = counted.filter((t) => t.status === 'passed').length
  return `${passed} of ${counted.length} passed${tests.outcome === 'finished' ? '' : `, and the run ended early (${tests.outcome})`}.`
}

// The fence is longer than any in the text, so the text cannot end it.
export function fenced(text, language = '') {
  const fence = '`'.repeat(Math.max(3, ...(text.match(/`+/g) ?? []).map((run) => run.length + 1)))
  return `${fence}${language}\n${text}\n${fence}`
}

const LANGUAGES = { py: 'python', md: 'markdown', json: 'json' }

export function projectMarkdown({ title, change, files, tests, timeline }) {
  return [
    `## Project: ${title}`,
    change && `Changed requirement: ${change.title}\n\n${change.text}`,
    `### Last test run\n\n${testSummary(tests)}`,
    tests?.results.map((t) => `- ${t.status}: \`${t.id}\``).join('\n'),
    timeline.length > 0 && `### Timeline\n\n${timeline.map(({ at, text }) => `- ${at} ${text.replace(/\s+/g, ' ')}`).join('\n')}`,
    ...files.map(({ path, text }) => `### ${path}\n\n${fenced(text, LANGUAGES[path.split('.').pop()])}`),
  ].filter(Boolean).join('\n\n')
}
