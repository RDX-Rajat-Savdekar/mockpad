import { useCallback, useEffect, useRef, useState } from 'react'
import { createSandbox } from '../runner/sandbox'
import { trackCount, trackTiming } from '../utils/telemetry'

// Java and C++ use the Judge0 CE public instance: free, no API key required.
const JUDGE0_IDS = { java: 62, cpp: 54 }
const JUDGE0_URL = 'https://ce.judge0.com'

const JUDGE0_LIMIT_MS = 30_000

const PRELOAD_DELAY_MS = 2000

// Checked here as well as in the sandbox, where room code can break the check. The
// server drops anyone who sends more than 2 MB.
const OUTPUT_LIMIT = 20_000
const clip = (value) => (typeof value === 'string' ? value.slice(0, OUTPUT_LIMIT) : '')

const STATUS = {
  loading: 'Loading Python… the first time can take a few seconds.',
  running: 'Running...',
}

const NOTES = {
  timeout: 'Stopped after 10 seconds. Check for an infinite loop, then run again.',
  crashed: 'Stopped because the program stopped responding, probably from using too much memory. Check it, then run again.',
  stopped: 'Stopped.',
  'too-long': 'Stopped because the output was too long. Print less, then run again.',
}

async function runOnJudge0(code, language, stopSignal) {
  const timeLimit = AbortSignal.timeout(JUDGE0_LIMIT_MS)
  try {
    const res = await fetch(`${JUDGE0_URL}/submissions?base64_encoded=false&wait=true`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source_code: code, language_id: JUDGE0_IDS[language] }),
      signal: AbortSignal.any([stopSignal, timeLimit]),
    })
    if (!res.ok) throw new Error(`status ${res.status}`)
    const data = await res.json()
    return { outcome: 'finished', output: data.stdout || data.stderr || data.compile_output || '' }
  } catch (err) {
    return {
      outcome: stopSignal.aborted ? 'stopped' : 'failed',
      output: '',
      error: timeLimit.aborted ? 'it took too long to answer' : err.message,
    }
  }
}

// `openLanguage` is the room's language once the room has loaded, or null before that.
export function useCodeRunner(openLanguage) {
  const [isRunning, setIsRunning] = useState(false)
  const sandboxRef = useRef(null)
  const stopRef = useRef(null)

  const getSandbox = useCallback(() => (sandboxRef.current ??= createSandbox()), [])

  useEffect(() => () => {
    sandboxRef.current?.dispose()
    sandboxRef.current = null
  }, [])

  // Python is about 6 MB, so fetch it once the room has settled instead of on the first run.
  useEffect(() => {
    if (openLanguage !== 'python') return undefined
    const timer = setTimeout(() => getSandbox().preparePython(), PRELOAD_DELAY_MS)
    return () => clearTimeout(timer)
  }, [openLanguage, getSandbox])

  // Returns the output string instead of setting state internally
  // so the caller (Room.jsx) can sync it via Y.Map
  async function runCode(code, language, onStatus) {
    setIsRunning(true)
    const startedAt = performance.now()
    let run
    if (JUDGE0_IDS[language]) {
      const request = new AbortController()
      stopRef.current = () => request.abort()
      run = runOnJudge0(code, language, request.signal)
    } else {
      const sandbox = getSandbox()
      stopRef.current = sandbox.stop
      // JavaScript starts too quickly for a loading message to be readable.
      run = sandbox.run(language, code, (status) => {
        if (language === 'python') onStatus(STATUS[status])
      })
    }
    const { outcome, output, error, disposed } = await run
    if (disposed) sandboxRef.current = null
    setIsRunning(false)

    if (outcome === 'failed') {
      trackCount('run_unavailable')
      return `The code runner is unavailable right now (${clip(error)}). Try again in a minute.`
    }
    if (outcome !== 'stopped') trackCount('run_ok')
    if (outcome === 'finished') trackTiming(`run_${language}`, performance.now() - startedAt)
    return [clip(output).trimEnd(), NOTES[outcome]].filter(Boolean).join('\n\n') || 'No output'
  }

  return { runCode, stopRun: () => stopRef.current?.(), isRunning }
}
