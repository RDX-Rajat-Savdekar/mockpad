import { useCallback, useEffect, useRef, useState } from 'react'
import * as Y from 'yjs'
import { addToLog, event, filesOf, readFiles, readTests, roundOf } from '../components/aicoding/round'
import { API_BASE } from '../utils/server'

const SHARE_EVERY_MS = 200
const ANSWER_LIMIT_MS = 100_000 // the server stops after 90 seconds, unless the connection to it died
const HISTORY = 8
const MAX_CHARS = 4000 // of each earlier message
const MAX_FILES_CHARS = 60_000 // together, the same as the server's limit

export function describeTests(result) {
  if (!result) return ''
  const name = { passed: 'PASSED', running: 'DID NOT FINISH', skipped: 'SKIPPED' }
  return [
    result.outcome === 'finished' ? '' : `The run ended early: ${result.outcome}.`,
    ...result.tests.map((t) => `${name[t.status] ?? 'FAILED'} ${t.id}${t.message ? `\n${t.message.slice(0, 800)}` : ''}`),
    result.tests.length ? '' : result.output.slice(-2000),
  ].filter(Boolean).join('\n')
}

// Only what everyone in the room can already see.
export function describeTask({ project, step, change }) {
  const { name, task } = project.steps[step]
  return [project.title, project.summary, `Current step: ${name}. ${task}`, change && `Changed requirement: ${change.title}. ${change.text}`]
    .filter(Boolean).join('\n')
}

function toHistory(log) {
  return log
    .filter((e) => (e.type === 'question' || (e.type === 'reply' && e.status !== 'failed')) && e.text)
    .slice(-HISTORY)
    .map((e) => ({ role: e.type === 'question' ? 'user' : 'assistant', content: e.text.slice(0, MAX_CHARS) }))
}

function clipFiles(files) {
  let left = MAX_FILES_CHARS
  return Object.fromEntries(Object.entries(files).map(([path, content]) => {
    const kept = content.slice(0, left)
    left -= kept.length
    return [path, kept]
  }))
}

// The service answers with one JSON object per line.
async function* readLines(body) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) return
    const lines = (buffer + value).split('\n')
    buffer = lines.pop()
    for (const line of lines) if (line) yield JSON.parse(line)
  }
}

const post = (route, body, signal) => fetch(`${API_BASE}/ai/${route}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal,
})

// `unlockedAt` changes when someone unlocks the assistant for this room.
export function useAssistant({ doc, roomId, me, unlockedAt }) {
  // state: checking, off, unreachable, locked or ready
  const [service, setService] = useState({ state: 'checking' })
  const [asking, setAsking] = useState(false)
  const stopRef = useRef(null)

  const check = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/ai/status?room=${encodeURIComponent(roomId)}`, { signal: AbortSignal.timeout(8000) })
      if (res.status === 403 || res.status === 404) return setService({ state: 'off' })
      const { available, needsCode, label } = await res.json()
      return setService({ state: !available ? 'off' : needsCode ? 'locked' : 'ready', label })
    } catch {
      return setService({ state: 'unreachable' })
    }
  }, [roomId])

  useEffect(() => { check() }, [check, unlockedAt])
  useEffect(() => () => stopRef.current?.abort(), [])

  // Returns what went wrong, or null.
  async function unlock(code) {
    try {
      const res = await post('unlock', { room: roomId, code }, AbortSignal.timeout(8000))
      if (!res.ok) return (await res.json()).error
      roundOf(doc).set('unlockedAt', Date.now())
      return null
    } catch {
      return 'The server did not answer. Try again.'
    }
  }

  async function ask(question, round, log) {
    const stop = new AbortController()
    stopRef.current = stop
    const timeLimit = AbortSignal.timeout(ANSWER_LIMIT_MS)
    setAsking(true)

    const answer = new Y.Text()
    const reply = new Y.Map(Object.entries({
      ...event('reply', { id: 'assistant', name: 'Assistant' }), text: answer, status: 'writing', client: doc.clientID,
    }))
    doc.transact(() => {
      addToLog(doc, event('question', me, { text: question }))
      addToLog(doc, reply)
    })

    let waiting = ''
    const share = () => {
      if (waiting) answer.insert(answer.length, waiting)
      waiting = ''
    }
    const timer = setInterval(share, SHARE_EVERY_MS)
    let status = 'failed'
    let error = 'The answer was cut off. Try again.'
    try {
      const res = await post('ask', {
        room: roomId,
        person: me.id,
        kind: round.project.kind,
        question,
        task: describeTask(round),
        tests: describeTests(readTests(roundOf(doc).get('tests'))),
        files: clipFiles(readFiles(filesOf(doc))),
        history: toHistory(log),
      }, AbortSignal.any([stop.signal, timeLimit]))
      if (!res.ok) {
        error = (await res.json()).error
        if (res.status === 401 || res.status === 503) check()
      } else {
        for await (const line of readLines(res.body)) {
          if (line.text) waiting += line.text
          if (line.error) error = line.error
          if (line.done) status = line.cut ? 'cut' : 'done'
        }
      }
    } catch {
      if (stop.signal.aborted) status = 'stopped'
      else error = timeLimit.aborted ? 'The assistant took too long. Try again.' : 'The server did not answer. Try again.'
    }
    clearInterval(timer)
    doc.transact(() => {
      share()
      reply.set('status', status)
      if (status === 'failed') reply.set('error', error)
    })
    setAsking(false)
  }

  return { service, check, unlock, ask, asking, stop: () => stopRef.current?.abort() }
}
