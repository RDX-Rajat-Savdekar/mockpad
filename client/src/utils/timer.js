// The room's timer. Every tab in the room reads these keys, so their format is fixed:
// timerRunning, timerStartedAt, timerElapsed, and timerDuration (null counts up).

export const TIMER_MINUTES = [30, 45, 60]

// "13" is 13 minutes and "1:30" a minute and a half. Anything else is null.
export function parseTimerLength(text) {
  const match = text.trim().match(/^(\d+)(?::(\d{1,2}))?$/)
  const ms = match ? (Number(match[1]) * 60 + Number(match[2] ?? 0)) * 1000 : 0
  return ms > 0 ? ms : null
}

// Anyone in the room can write these, so anything but a number counts as not set.
export const asNumber = (value, fallback) => (Number.isFinite(value) ? value : fallback)

export const timerDuration = (map) => asNumber(map.get('timerDuration'), null)

export function timerElapsed(map, now = Date.now()) {
  const startedAt = asNumber(map.get('timerStartedAt'), 0)
  const elapsed = asNumber(map.get('timerElapsed'), 0)
  return map.get('timerRunning') && startedAt ? elapsed + (now - startedAt) : elapsed
}

export function startTimer(map, now = Date.now()) {
  if (map.get('timerRunning')) return
  map.set('timerRunning', true)
  map.set('timerStartedAt', now)
}

export function pauseTimer(map, now = Date.now()) {
  if (!map.get('timerRunning')) return
  const elapsed = timerElapsed(map, now)
  map.set('timerRunning', false)
  map.set('timerElapsed', elapsed)
  map.set('timerStartedAt', null)
}

export function resetTimer(map) {
  map.set('timerRunning', false)
  map.set('timerStartedAt', null)
  map.set('timerElapsed', 0)
}

export function setTimerDuration(map, ms) {
  map.set('timerDuration', ms)
  resetTimer(map)
}
