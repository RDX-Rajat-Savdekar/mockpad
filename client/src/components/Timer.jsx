import { useState, useEffect } from 'react'
import { TIMER_MINUTES, parseTimerLength, pauseTimer, resetTimer, setTimerDuration, startTimer, timerDuration, timerElapsed } from '../utils/timer'
import { closePopover } from '../utils/popover'
import Icon from './room/Icon'
import Popover from './room/Popover'
import '../styles/timer.css'

const HOUR_MS = 60 * 60 * 1000
const RING_R = 10
const RING_CIRC = 2 * Math.PI * RING_R

function formatMs(ms) {
  const totalSec = Math.floor(Math.max(0, ms) / 1000)
  const m = Math.floor(totalSec / 60).toString().padStart(2, '0')
  const s = (totalSec % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}

// What the timer shows now: the time, how full the ring is, and how urgent it is.
function read(sharedMap) {
  const duration = timerDuration(sharedMap)
  const elapsed = timerElapsed(sharedMap)
  if (duration === null) return { display: formatMs(elapsed), ratio: (elapsed % HOUR_MS) / HOUR_MS }
  const ratio = Math.max(0, Math.min(1, (duration - elapsed) / duration))
  return { display: formatMs(duration - elapsed), ratio, urgency: ratio === 0 ? 'over' : ratio <= 0.25 ? 'soon' : undefined }
}

export default function Timer({ sharedMap }) {
  const [{ display, ratio, urgency }, setShown] = useState(() => read(sharedMap))
  const [running, setRunning] = useState(false)
  const [duration, setDuration] = useState(null)
  const [expired, setExpired] = useState(false)
  // key bumped when expired so the CSS animation re-triggers on each expiry
  const [expiredKey, setExpiredKey] = useState(0)

  // Local tick every 500ms
  useEffect(() => {
    const id = setInterval(() => {
      const dur = timerDuration(sharedMap)
      setShown(read(sharedMap))

      // Auto-stop countdown at zero
      if (dur != null && timerElapsed(sharedMap) >= dur && sharedMap.get('timerRunning')) {
        sharedMap.set('timerRunning', false)
        sharedMap.set('timerElapsed', dur)
        sharedMap.set('timerStartedAt', null)
        setExpiredKey((k) => k + 1)
        setExpired(true)
        setTimeout(() => setExpired(false), 2000)
      }
    }, 500)
    return () => clearInterval(id)
  }, [sharedMap])

  // Observe remote changes
  useEffect(() => {
    function onMapChange() {
      setRunning(Boolean(sharedMap.get('timerRunning')))
      setDuration(timerDuration(sharedMap))
      setShown(read(sharedMap))
    }
    sharedMap.observe(onMapChange)
    onMapChange()
    return () => sharedMap.unobserve(onMapChange)
  }, [sharedMap])

  return (
    <div className="timer" role="group" aria-label="Timer" data-urgency={urgency}>
      <button
        className="timer-control"
        onClick={() => (running ? pauseTimer(sharedMap) : startTimer(sharedMap))}
        aria-label={running ? 'Pause timer' : 'Start timer'}
        title={running ? 'Pause timer' : 'Start timer'}
      >
        <Icon name={running ? 'pause' : 'play'} size={14} />
      </button>
      <Popover
        id="timer-menu"
        label="Timer settings"
        width={250}
        className="timer-time"
        aria-label={`${display}, timer settings`}
        title="Set the length, or reset"
        trigger={(
          <>
            <svg width="18" height="18" viewBox="0 0 26 26" aria-hidden="true" key={expired ? expiredKey : 'ring'}>
              <circle cx="13" cy="13" r={RING_R} fill="none" stroke="var(--border-control)" strokeWidth="3" />
              <circle
                cx="13" cy="13" r={RING_R}
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeDasharray={RING_CIRC}
                strokeDashoffset={RING_CIRC * (1 - ratio)}
                transform="rotate(-90 13 13)"
                className={expired ? 'timer-arc ring-expired' : 'timer-arc'}
              />
            </svg>
            <span className="timer-digits">{display}</span>
            <Icon name="down" size={12} />
          </>
        )}
      >
        <TimerSettings
          duration={duration}
          onLength={(ms) => {
            setTimerDuration(sharedMap, ms)
            closePopover('timer-menu')
          }}
          onReset={() => {
            resetTimer(sharedMap)
            closePopover('timer-menu')
          }}
        />
      </Popover>
    </div>
  )
}

function TimerSettings({ duration, onLength, onReset }) {
  const [custom, setCustom] = useState('')
  const [invalid, setInvalid] = useState(false)

  function handleSubmit(e) {
    e.preventDefault()
    const ms = parseTimerLength(custom)
    setInvalid(ms === null)
    if (ms === null) return
    setCustom('')
    onLength(ms)
  }

  return (
    <div className="timer-settings">
      <div className="timer-lengths">
        {TIMER_MINUTES.map((minutes) => (
          <button key={minutes} className="button" onClick={() => onLength(minutes * 60_000)} aria-pressed={duration === minutes * 60_000}>
            {minutes} min
          </button>
        ))}
        <button className="button" onClick={() => onLength(null)} aria-pressed={duration === null} title="Count up from zero">Stopwatch</button>
      </div>
      <form onSubmit={handleSubmit} noValidate>
        <input
          id="timer-custom"
          value={custom}
          onChange={(e) => {
            setCustom(e.target.value)
            setInvalid(false)
          }}
          aria-label="Timer length, in minutes or as minutes:seconds"
          aria-invalid={invalid}
          autoComplete="off"
          placeholder="Minutes, or 1:30"
        />
        <button className="button">Set</button>
      </form>
      <p role={invalid ? 'alert' : undefined} data-invalid={invalid || undefined}>
        {invalid ? 'Write minutes, like 25, or 1:30.' : 'A new length starts from the beginning.'}
      </p>
      <button className="button" onClick={onReset}><Icon name="reset" size={14} />Reset timer</button>
    </div>
  )
}
