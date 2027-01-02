import { API_BASE } from './server'
import { readText, writeText } from './browserStore.js'
import { pageOf, sourceOf } from './visits.js'

// Anonymous usage and speed numbers for the admin page. Never pass room IDs,
// names, code or notes: error messages are left out because they can quote them.

const FLUSH_MS = 10_000
const MAX_QUEUE = 50
const VISIT_KEY = 'mockpad-last-visit'
const STEP_S = 10
const PRESENT_MS = 2 * 60_000 // after this long without a key or the mouse, nobody is reading
const on = !navigator.webdriver // tests that drive a browser are not visitors
let queue = []

function flush() {
  if (queue.length === 0) return
  const body = JSON.stringify({ events: queue })
  queue = []
  // text/plain avoids a CORS preflight, which sendBeacon cannot make on page close.
  navigator.sendBeacon?.(`${API_BASE}/telemetry`, new Blob([body], { type: 'text/plain' }))
}

function push(event) {
  if (on && queue.length < MAX_QUEUE) queue.push(event)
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

// People are counted here, by remembering in this browser that it was counted today, so no
// ID that could follow somebody is ever made or sent.
function countVisitor() {
  const today = new Date().toISOString().slice(0, 10)
  const last = readText(VISIT_KEY)
  if (last === today || writeText(VISIT_KEY, today)) return
  trackCount('visitor')
  if (!last) trackCount('visitor_new')
  trackCount(`from_${sourceOf(document.referrer)}`)
}

let page // the one that is open
let present = 0

// Seconds the page was in front of somebody. A tab left open does not count.
function countTime() {
  if (page && document.visibilityState === 'visible' && Date.now() - present < PRESENT_MS) trackCount(`time_${page}`)
}

// Only buttons that were given a name for this, with data-click.
function countClick(event) {
  const name = event.target.closest?.('a, button')?.closest('[data-click]')?.dataset.click
  if (name) trackCount(`click_${name}`)
}

// Umami only hears which page it is. The full address of a room lets anyone in.
export function trackPage(path) {
  page = pageOf(path)
  present = Date.now()
  if (!page || !on) return
  trackCount(`page_${page}`)
  const from = sourceOf(document.referrer) === 'direct' ? '' : new URL(document.referrer).origin
  const url = page === 'home' ? '/' : `/${page}`
  const tell = () => window.umami?.track((props) => ({ ...props, url, title: 'MockPad', referrer: from }))
  if (window.umami) tell()
  else document.querySelector('script[data-website-id]')?.addEventListener('load', tell, { once: true })
}

export function startTelemetry() {
  trackCount('app_load')
  countVisitor()
  document.addEventListener('click', countClick, true)
  for (const sign of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']) {
    document.addEventListener(sign, () => { present = Date.now() }, { capture: true, passive: true })
  }
  setInterval(countTime, STEP_S * 1000)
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
