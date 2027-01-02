// What Judge0 found, as the text to show. The numbers are its own: https://ce.judge0.com/statuses
const TIME_LIMIT = 5
const FIRST_CRASH = 7
const LAST_CRASH = 12

export function readJudge0({ status, stdout, stderr, compile_output: compiler }) {
  const { id, description } = status
  // Still waiting in its queue, or broken itself.
  if (id < 3 || id > LAST_CRASH) throw new Error(description)
  const ending = id === TIME_LIMIT ? 'Stopped because it took too long. Check for an infinite loop, then run again.'
    : id >= FIRST_CRASH ? `The program crashed: ${description}.`
      : ''
  return [stdout, stderr, ending].filter(Boolean).map((text) => text.trimEnd()).join('\n\n') || compiler || ''
}
