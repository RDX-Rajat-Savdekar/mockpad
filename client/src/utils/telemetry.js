import { API_BASE } from './server'

// Anonymous usage and speed numbers for the admin page. Never pass room IDs,
// names, code or notes: error messages are left out because they can quote them.

const FLUSH_MS = 10_000
const MAX_QUEUE = 50
let queue = []

function flush() {
  if (queue.length === 0) return
  const body = JSON.stringify({ events: queue })
  queue = []
  // text/plain avoids a CORS preflight, which sendBeacon cannot make on page close.
  navigator.sendBeacon?.(`${API_BASE}/telemetry`, new Blob([body], { type: 'text/plain' }))
}

function push(event) {
  if (queue.length < MAX_QUEUE) queue.push(event)
}

export const trackCount = (name) => push({ type: 'count', name })
export const trackTiming = (name, ms) => push({ type: 'timing', name, ms: Math.round(ms) })

export function trackError(error) {
  const frame = error?.stack?.match(/([\w.-]+\.jsx?)[^:\s]*:(\d+):(\d+)/)
  push({
    type: 'error',
    name: error?.name ?? 'UnknownError',
    where: frame ? `${frame[1]}:${frame[2]}:${frame[3]}` : 'unknown',
  })
}

export function startTelemetry() {
  trackCount('app_load')
  window.addEventListener('error', (e) => e.error && trackError(e.error))
  window.addEventListener('unhandledrejection', (e) => trackError(e.reason))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
  })
  new PerformanceObserver((list, observer) => {
    const paint = list.getEntriesByName('first-contentful-paint')[0]
    if (!paint) return
    trackTiming('first_paint', paint.startTime)
    observer.disconnect()
  }).observe({ type: 'paint', buffered: true })
  setInterval(flush, FLUSH_MS)
}
