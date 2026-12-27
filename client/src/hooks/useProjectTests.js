import { useEffect, useRef, useState } from 'react'
import { createSandbox } from '../runner/sandbox'
import { addToLog, event, filesOf, readFiles, roundOf } from '../components/aicoding/round'

const PRELOAD_DELAY_MS = 2000
const MAX_TESTS = 200
const MAX_OUTPUT = 6000
const MAX_MESSAGES = 30_000 // characters, all tests together

function shorten(tests) {
  let left = MAX_MESSAGES
  return tests.slice(0, MAX_TESTS).map((test) => {
    const message = test.message?.slice(0, left) ?? ''
    left -= message.length
    return { ...test, message }
  })
}

// Runs the project's tests in this browser and shares the result with the room.
export function useProjectTests(doc, me, canRun) {
  const [status, setStatus] = useState(null) // null, 'loading' or 'running'
  const sandboxRef = useRef(null)
  const getSandbox = () => (sandboxRef.current ??= createSandbox())

  useEffect(() => () => {
    sandboxRef.current?.dispose()
    sandboxRef.current = null
  }, [])

  useEffect(() => {
    if (!canRun) return undefined
    const timer = setTimeout(() => (sandboxRef.current ??= createSandbox()).preparePython(), PRELOAD_DELAY_MS)
    return () => clearTimeout(timer)
  }, [canRun])

  async function run() {
    const round = roundOf(doc)
    const startedAt = round.get('current')?.startedAt
    setStatus('loading')
    round.set('testRunner', { client: doc.clientID, name: me.name })
    const { outcome, output, error, tests, disposed } = await getSandbox()
      .runTests(readFiles(filesOf(doc).toJSON()), setStatus)
    if (disposed) sandboxRef.current = null
    setStatus(null)
    doc.transact(() => {
      round.delete('testRunner')
      if (round.get('current')?.startedAt !== startedAt) return // another project was started
      round.set('tests', { outcome, error: error ?? '', output: output.slice(-MAX_OUTPUT), tests: shorten(tests), name: me.name })
      const passed = tests.filter((t) => t.status === 'passed').length
      addToLog(doc, event('tests', me, { outcome, passed, failed: tests.filter((t) => t.status !== 'skipped').length - passed }))
    })
  }

  return { run, stop: () => sandboxRef.current?.stop(), status }
}
