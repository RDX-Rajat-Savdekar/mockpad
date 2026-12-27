// The room's timer. Every tab in the room reads these keys, so their format is fixed:
// timerRunning, timerStartedAt, timerElapsed, and timerDuration (null counts up).

export function timerElapsed(map, now = Date.now()) {
  const startedAt = map.get('timerStartedAt')
  const elapsed = map.get('timerElapsed') ?? 0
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
