import { useState, useEffect, useRef } from 'react'
import { pauseTimer, resetTimer, setTimerDuration, startTimer, timerElapsed } from '../utils/timer'
import Icon from './room/Icon'
import '../styles/timer.css'

const PRESETS = [
  { label: '30m', ms: 30 * 60 * 1000 },
  { label: '45m', ms: 45 * 60 * 1000 },
  { label: '1h',  ms: 60 * 60 * 1000 },
]

const HOUR_MS = 60 * 60 * 1000
const RING_R = 10
const RING_CIRC = 2 * Math.PI * RING_R  // ≈ 62.83

function ringColor(ratio, isCountdown) {
  if (!isCountdown) return 'var(--select-text)' // stopwatch → blue
  if (ratio > 0.5)  return 'var(--ok-text)' // >50% left → green
  if (ratio > 0.25) return 'var(--amber)' // 25–50% → amber
  return 'var(--error)' // <25% → red
}

export default function Timer({ sharedMap }) {
  const [display, setDisplay] = useState('00:00')
  const [running, setRunning] = useState(false)
  const [duration, setDuration] = useState(null)
  const [ratio, setRatio] = useState(0)
  const [expired, setExpired] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editVal, setEditVal] = useState('')
  const inputRef = useRef(null)
  // key bumped when expired so the CSS animation re-triggers on each expiry
  const [expiredKey, setExpiredKey] = useState(0)

  function formatMs(ms) {
    const totalSec = Math.floor(Math.max(0, ms) / 1000)
    const m = Math.floor(totalSec / 60).toString().padStart(2, '0')
    const s = (totalSec % 60).toString().padStart(2, '0')
    return `${m}:${s}`
  }

  function computeDisplay(elapsed, dur) {
    if (dur != null) return formatMs(Math.max(0, dur - elapsed))
    return formatMs(elapsed)
  }

  function computeRatio(elapsed, dur) {
    if (dur != null) return Math.max(0, Math.min(1, (dur - elapsed) / dur))
    return (elapsed % HOUR_MS) / HOUR_MS
  }

  // Local tick every 500ms
  useEffect(() => {
    const id = setInterval(() => {
      const elapsed = timerElapsed(sharedMap)
      const dur = sharedMap.get('timerDuration') ?? null
      setDisplay(computeDisplay(elapsed, dur))
      setRatio(computeRatio(elapsed, dur))

      // Auto-stop countdown at zero
      if (dur != null && elapsed >= dur && sharedMap.get('timerRunning')) {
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
      const isRunning = sharedMap.get('timerRunning') ?? false
      const dur       = sharedMap.get('timerDuration') ?? null
      const elapsed   = timerElapsed(sharedMap)
      setRunning(isRunning)
      setDuration(dur)
      setDisplay(computeDisplay(elapsed, dur))
      setRatio(computeRatio(elapsed, dur))
    }
    sharedMap.observe(onMapChange)
    onMapChange()
    return () => sharedMap.unobserve(onMapChange)
  }, [sharedMap])

  function handleReset() {
    resetTimer(sharedMap)
    setExpired(false)
  }
  function handleDuration(ms) {
    setTimerDuration(sharedMap, ms)
    setExpired(false)
  }
  function handleDigitClick() {
    if (running) return  // don't edit while ticking
    setEditVal('')
    setEditing(true)
    setTimeout(() => inputRef.current?.focus(), 0)
  }

  // Parse "13" → 13 min, "1:30" → 1m30s, "90" → 90 min
  function parseInput(raw) {
    const s = raw.trim()
    if (!s) return null
    if (s.includes(':')) {
      const [mPart, sPart] = s.split(':')
      const m = parseInt(mPart, 10) || 0
      const sec = parseInt(sPart, 10) || 0
      return (m * 60 + sec) * 1000
    }
    const n = parseInt(s, 10)
    if (isNaN(n) || n <= 0) return null
    return n * 60 * 1000
  }

  function commitEdit() {
    setEditing(false)
    const ms = parseInput(editVal)
    if (ms == null) return  // invalid — just close, keep current state
    handleDuration(ms)
  }

  function handleEditKey(e) {
    if (e.key === 'Enter') commitEdit()
    if (e.key === 'Escape') setEditing(false)
  }

  const isCountdown = duration != null
  const color = ringColor(ratio, isCountdown)
  const ringOffset = RING_CIRC * (1 - ratio)

  // Split '00:00' into individual chars for per-digit animation
  const chars = display.split('')  // ['0','0',':','0','0']

  return (
    <div className="timer" role="group" aria-label="Timer">
      <div className="timer-presets">
        <button onClick={() => handleDuration(null)} aria-pressed={duration === null} title="Count up from zero">Stopwatch</button>
        {PRESETS.map(({ label, ms }) => (
          <button key={label} onClick={() => handleDuration(ms)} aria-pressed={duration === ms} title={`Count down from ${label}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="timer-display">
        <svg width="24" height="24" viewBox="0 0 26 26" aria-hidden="true" key={expired ? expiredKey : 'ring'}>
          <circle cx="13" cy="13" r={RING_R} fill="none" stroke="var(--border)" strokeWidth="2" />
          <circle
            cx="13" cy="13" r={RING_R}
            fill="none"
            stroke={color}
            strokeWidth="2"
            strokeDasharray={RING_CIRC}
            strokeDashoffset={ringOffset}
            strokeLinecap="round"
            transform="rotate(-90 13 13)"
            className={expired ? 'timer-arc ring-expired' : running ? 'timer-arc ring-running' : 'timer-arc'}
          />
        </svg>

        {editing ? (
          <input
            ref={inputRef}
            value={editVal}
            onChange={(e) => setEditVal(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={handleEditKey}
            aria-label="Timer length, in minutes or as minutes:seconds"
            placeholder="mm:ss"
            className="timer-input"
          />
        ) : (
          <button
            className="timer-digits"
            style={{ color }}
            onClick={handleDigitClick}
            disabled={running}
            aria-label={`${display}${running ? '' : ', set a custom time'}`}
            title={running ? 'Pause to set a custom time' : 'Set a custom time'}
          >
            {chars.map((ch, i) => <span key={i + ch} className={ch === ':' ? '' : 'digit-flip'}>{ch}</span>)}
          </button>
        )}

        <button
          className="timer-control"
          onClick={() => (running ? pauseTimer(sharedMap) : startTimer(sharedMap))}
          aria-label={running ? 'Pause timer' : 'Start timer'}
          title={running ? 'Pause timer' : 'Start timer'}
        >
          <Icon name={running ? 'pause' : 'play'} size={14} />
        </button>
        <button className="timer-control" onClick={handleReset} aria-label="Reset timer" title="Reset timer">
          <Icon name="reset" size={14} />
        </button>
      </div>
    </div>
  )
}
