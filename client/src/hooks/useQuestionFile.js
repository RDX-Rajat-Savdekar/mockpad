import { useCallback, useEffect, useState } from 'react'
import { trackError } from '../utils/telemetry'

const BASE = '/questions/v1'
const cache = new Map() // path → promise

export function loadQuestionFile(path) {
  // The question id comes from the shared document, which anyone in the room can write.
  if (!/^(index|(prompt|guide|followups)\/[a-z0-9-]+|followups\/[a-z0-9-]+\/\d{1,3})$/.test(path)) {
    return Promise.reject(new Error('Unknown question'))
  }
  if (!cache.has(path)) {
    const request = fetch(`${BASE}/${path}.json`, { signal: AbortSignal.timeout(10_000) }).then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return res.json()
    })
    request.catch((error) => {
      cache.delete(path)
      trackError(error)
    })
    cache.set(path, request)
  }
  return cache.get(path)
}

// Pass null to load nothing.
export function useQuestionFile(path) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({})
  const key = `${path}#${attempt}`

  useEffect(() => {
    if (!path) return undefined
    let current = true
    loadQuestionFile(path).then(
      (data) => current && setResult({ key, data }),
      () => current && setResult({ key, failed: true }),
    )
    return () => { current = false }
  }, [path, key])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  const { data = null, failed = false } = result.key === key ? result : {}
  return { data, failed, retry }
}
