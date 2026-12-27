import { useEffect, useRef, useState } from 'react'
import { createSandbox } from '../runner/sandbox'
import { addToLog, event, filesOf, readFiles, readTests, roundOf } from '../components/aicoding/round'

const PRELOAD_DELAY_MS = 2000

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
    const result = await getSandbox().runTests(readFiles(filesOf(doc)), setStatus)
    const shared = readTests(result)
    if (result.disposed) sandboxRef.current = null
    setStatus(null)
    doc.transact(() => {
      round.delete('testRunner')
      if (round.get('current')?.startedAt !== startedAt) return // another project was started
      round.set('tests', shared)
      const { outcome, tests } = shared
      const passed = tests.filter((t) => t.status === 'passed').length
      addToLog(doc, event('tests', me, { outcome, passed, failed: tests.filter((t) => t.status !== 'skipped').length - passed }))
    })
  }

  return { run, stop: () => sandboxRef.current?.stop(), status }
}
