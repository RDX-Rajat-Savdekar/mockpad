const fs = require('fs')
const path = require('path')

// Daily counters, timings and peaks, and one line for each session: when, how long and how
// far it got. Room IDs, names, code, notes, IP addresses and anything that tells one
// visitor from another must never be recorded here.

const RETAIN_DAYS = 90
const FLUSH_MS = 30 * 1000
const MAX_SESSIONS = 2000
const MAX_ERRORS_PER_SOURCE = 25
const MAX_CLIENT_EVENTS_PER_MIN = 600
const BUCKETS_MS = [25, 50, 100, 250, 500, 1000, 2000, 4000, 8000, 15000, 30000, 60000]

// The endpoint is public, so browsers may only report these names.
const PAGES = ['home', 'room', 'interview', 'stories', 'history', 'videos']
const CLIENT_COUNTS = new Set([
  'app_load', 'run_ok', 'run_unavailable', 'room_sync_timeout', 'visitor', 'visitor_new',
  ...PAGES.map((page) => `page_${page}`),
  ...PAGES.map((page) => `time_${page}`), // each is 10 seconds
  ...[
    'create_room', 'access_code', 'join_room', 'ai_round', 'round_card', 'start_round', 'video', 'qbank', 'run_code', 'copy_link',
    'start_interview', 'browse_qbank', 'hint', 'pause_and_ask', 'draw_this', 'end_interview', 'save_pdf', 'view', 'tour_skip', 'tour_done', 'round_guide',
  ].map((button) => `click_${button}`),
  ...['direct', 'google', 'github', 'linkedin', 'social', 'other'].map((source) => `from_${source}`),
])
const CLIENT_TIMINGS = new Set([
  'first_paint', 'room_sync', 'run_python', 'run_javascript', 'run_java', 'run_cpp',
])
const CLIENT_ERRORS = new Set([
  'Error', 'TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'URIError', 'AggregateError',
  'AbortError', 'DataCloneError', 'InvalidStateError', 'NetworkError', 'NotAllowedError',
  'NotFoundError', 'NotReadableError', 'NotSupportedError', 'QuotaExceededError', 'SecurityError',
  'TimeoutError',
])
const SOURCE_LOCATION = /^[\w.-]{1,60}\.jsx?:\d{1,7}:\d{1,7}$/

const today = () => new Date().toISOString().slice(0, 10)
const emptyDay = () => ({ counts: {}, timings: {}, peaks: {} })

function percentile(timing, p) {
  const target = timing.n * p
  let seen = 0
  for (let i = 0; i < timing.buckets.length; i++) {
    seen += timing.buckets[i]
    if (seen >= target) return Math.min(BUCKETS_MS[i] ?? timing.max, timing.max)
  }
  return timing.max
}

function createTelemetry(dir) {
  const file = path.join(dir, 'daily.json')
  let state = { days: {}, errors: [], sessions: [] }
  let dirty = false
  let windowStart = 0
  let windowCount = 0

  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'))
    state = { days: saved.days ?? {}, errors: saved.errors ?? [], sessions: Array.isArray(saved.sessions) ? saved.sessions.filter((s) => Number.isFinite(s?.at) && Array.isArray(s.steps)) : [] }
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error('[telemetry] could not read saved data, keeping a copy:', err.message)
      try { fs.renameSync(file, `${file}.unreadable-${Date.now()}`) } catch { /* nothing to keep */ }
    }
  }

  function day() {
    dirty = true
    return (state.days[today()] ??= emptyDay())
  }

  function count(name, by = 1) {
    const { counts } = day()
    counts[name] = (counts[name] ?? 0) + by
  }

  function timing(name, ms) {
    const { timings } = day()
    const t = (timings[name] ??= { n: 0, max: 0, buckets: Array(BUCKETS_MS.length + 1).fill(0) })
    const slot = BUCKETS_MS.findIndex((limit) => ms <= limit)
    t.buckets[slot === -1 ? BUCKETS_MS.length : slot]++
    t.n++
    t.max = Math.max(t.max, Math.round(ms))
  }

  function peak(name, value) {
    const { peaks } = day()
    if (value > (peaks[name] ?? 0)) peaks[name] = value
  }

  function error(source, name, where) {
    count(`${source}_error`)
    const known = state.errors.find((e) => e.source === source && e.name === name && e.where === where)
    if (known) {
      known.count++
      known.lastAt = Date.now()
    } else {
      state.errors.push({ source, name, where, count: 1, lastAt: Date.now() })
    }
    state.errors.sort((a, b) => b.lastAt - a.lastAt)
    // Capped per source so a flood of browser errors cannot push out server ones.
    const kept = {}
    state.errors = state.errors.filter((e) => (kept[e.source] = (kept[e.source] ?? 0) + 1) <= MAX_ERRORS_PER_SOURCE)
  }

  // `record` may still get another step afterwards.
  function session(record) {
    dirty = true
    state.sessions.push(record)
    if (state.sessions.length > MAX_SESSIONS) state.sessions.shift()
  }

  // Returns false when the shared per-minute budget is used up.
  function ingestClient(payload) {
    const now = Date.now()
    if (now - windowStart > 60000) { windowStart = now; windowCount = 0 }
    const events = Array.isArray(payload?.events) ? payload.events.slice(0, 50) : []
    for (const e of events) {
      if (++windowCount > MAX_CLIENT_EVENTS_PER_MIN) return false
      if (e?.type === 'count' && CLIENT_COUNTS.has(e.name)) count(e.name)
      else if (e?.type === 'timing' && CLIENT_TIMINGS.has(e.name) && typeof e.ms === 'number' && e.ms >= 0 && e.ms <= 600000) timing(e.name, e.ms)
      else if (e?.type === 'error') {
        const name = CLIENT_ERRORS.has(e.name) ? e.name : 'OtherError'
        const where = typeof e.where === 'string' && SOURCE_LOCATION.test(e.where) ? e.where : 'unknown'
        error('client', name, where)
      }
    }
    return true
  }

  function summary(days = 14) {
    const out = []
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10)
      const d = state.days[date] ?? emptyDay()
      const timings = {}
      for (const [name, t] of Object.entries(d.timings)) {
        timings[name] = { n: t.n, p50: percentile(t, 0.5), p95: percentile(t, 0.95), max: t.max }
      }
      out.push({ date, counts: d.counts, peaks: d.peaks, timings })
    }
    const since = Date.parse(out[0].date)
    return { days: out, errors: state.errors, sessions: state.sessions.filter((s) => s.at >= since) }
  }

  function flush() {
    if (!dirty) return
    const cutoff = new Date(Date.now() - RETAIN_DAYS * 86400000).toISOString().slice(0, 10)
    for (const date of Object.keys(state.days)) if (date < cutoff) delete state.days[date]
    state.sessions = state.sessions.filter((s) => s.at >= Date.parse(cutoff))
    try {
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(`${file}.tmp`, JSON.stringify(state))
      fs.renameSync(`${file}.tmp`, file)
      dirty = false
    } catch (err) {
      console.error('[telemetry] flush failed:', err.message)
    }
  }

  setInterval(flush, FLUSH_MS).unref()
  return { count, timing, peak, error, session, ingestClient, summary, flush }
}

module.exports = { createTelemetry }
