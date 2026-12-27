import { test } from 'node:test'
import assert from 'node:assert'
import { pauseTimer, setTimerDuration, startTimer, timerDuration, timerElapsed } from '../src/utils/timer.js'

test('time adds up across pauses, and a second start does not lose any', () => {
  const map = new Map()
  setTimerDuration(map, 60_000)
  startTimer(map, 1000)
  startTimer(map, 5000)
  assert.strictEqual(timerElapsed(map, 6000), 5000)
  pauseTimer(map, 6000)
  pauseTimer(map, 9000)
  assert.strictEqual(timerElapsed(map, 9000), 5000)
  startTimer(map, 10_000)
  assert.strictEqual(timerElapsed(map, 11_000), 6000)
  assert.strictEqual(map.get('timerDuration'), 60_000)
})

test('values that are not numbers count as not set', () => {
  const map = new Map([['timerRunning', true], ['timerStartedAt', 'x'], ['timerElapsed', {}], ['timerDuration', '45']])
  assert.strictEqual(timerElapsed(map), 0)
  assert.strictEqual(timerDuration(map), null)
})
