import { useEffect, useRef, useState } from 'react'
import { useVoiceCall } from '../../hooks/useVoiceCall'
import './VoicePanel.css'

const START_COMMAND = 'uv run --project voice mockpad-voice'
const PROBLEMS = ['denied', 'no-mic', 'lost', 'error']
const TITLES = {
  connecting: 'Connecting…',
  offline: 'Not available',
  loading: 'Starting up…',
  ready: 'Ready',
  mic: 'Waiting for the microphone…',
  starting: 'Joining the call…',
  denied: 'Microphone blocked',
  'no-mic': 'No microphone',
  lost: 'Connection lost',
  error: 'Something went wrong',
  ended: 'Interview ended',
}
const LIVE_TITLES = { listening: 'Listening', thinking: 'Thinking…', speaking: 'Speaking', muted: 'You are muted' }

function bubbleStatus({ phase, speaking, thinking, muted }) {
  if (PROBLEMS.includes(phase)) return 'problem'
  if (phase === 'starting') return 'starting'
  if (phase !== 'live') return 'idle'
  if (speaking) return 'speaking'
  if (thinking) return 'thinking'
  return muted ? 'muted' : 'listening'
}

function CopyCommand() {
  const [label, setLabel] = useState('Copy')

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(START_COMMAND)
      setLabel('Copied')
    } catch {
      setLabel('Select it to copy')
    }
    setTimeout(() => setLabel('Copy'), 2000)
  }

  return (
    <div className="voice-command">
      <code>{START_COMMAND}</code>
      <button className="voice-btn" onClick={handleCopy}>{label}</button>
    </div>
  )
}

function Body({ phase, message, hosted }) {
  switch (phase) {
    case 'offline':
      return (
        <>
          <p>The voice interviewer is not available on this site right now. You can run it on your own Mac: open Terminal in your mockpad folder and run:</p>
          <CopyCommand />
          <p>When it says “Ready”, press Retry. If your browser asks to reach devices or apps on this computer, allow it.</p>
        </>
      )
    case 'loading':
      return <p>Loading the voice models. This usually takes under 30 seconds, and longer the first time.</p>
    case 'ready':
      return (
        <>
          <p>A spoken practice interview about the code in this room. Talk normally, and talk over it whenever you like.</p>
          <p className="voice-note">
            Only you hear it.{' '}
            {hosted
              ? 'Your voice, the question and the room’s code go to OpenAI.'
              : 'Your voice stays on this Mac; the words, the question and the room’s code go to Claude.'}
          </p>
        </>
      )
    case 'mic':
      return <p>Allow the microphone in your browser’s prompt to join the call.</p>
    case 'denied':
      return <p>This page is not allowed to use the microphone. Click the icon beside the address bar, allow the microphone, then try again.</p>
    case 'no-mic':
      return <p>No microphone could be opened. Connect one, or close the app that is using it, then try again.</p>
    case 'lost':
      return (
        <p>
          The interviewer stopped responding, so the call ended. Your code is safe.{' '}
          {hosted ? 'Check your connection, then reconnect.' : 'Check that it is still running in Terminal, then reconnect.'}
        </p>
      )
    case 'error':
    case 'ended':
      return message && <p>{message}</p>
    default:
      return null
  }
}

const ACTIONS = {
  offline: ['Retry', 'connect'],
  ready: ['Start interview', 'start'],
  denied: ['Try again', 'start'],
  'no-mic': ['Try again', 'start'],
  lost: ['Reconnect', 'connect'],
  error: ['Start again', 'start'],
  ended: ['Start again', 'start'],
}

export default function VoicePanel({ open, onClose, onStatus, bubbleRef, room }) {
  const { call, ...state } = useVoiceCall(room, bubbleRef)
  const { phase, muted, captions, hosted, needsCode } = state
  const [code, setCode] = useState('')
  const panelRef = useRef(null)
  const status = bubbleStatus(state)
  const inCall = phase === 'live' || phase === 'starting'
  const action = ACTIONS[phase]

  useEffect(() => onStatus(status), [onStatus, status])

  useEffect(() => {
    if (open) panelRef.current.focus()
  }, [open])

  // The button just pressed is often gone in the next state; keep the keyboard in the panel.
  useEffect(() => {
    if (open && document.activeElement === document.body) panelRef.current.focus()
  }, [open, phase])

  return (
    <section
      ref={panelRef}
      className="voice-panel"
      role="dialog"
      aria-label="AI interviewer"
      tabIndex={-1}
      hidden={!open}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <header>
        <img className="voice-avatar" src="/assistant-avatar.jpg" alt="" />
        <span className="voice-name">Interviewer</span>
        <span role="status" className="voice-status" data-status={status}>
          {phase === 'live' ? LIVE_TITLES[status] : TITLES[phase]}
        </span>
        <button className="voice-close" onClick={onClose} aria-label={inCall ? 'Hide panel, stay in the call' : 'Close'}>×</button>
      </header>

      <div className="voice-body">
        <Body {...state} />
        {needsCode && action?.[1] === 'start' && (
          <form
            id="voice-code"
            className="voice-code"
            onSubmit={(e) => {
              e.preventDefault()
              call.start(code)
            }}
          >
            <label htmlFor="voice-code-input">Access code from the site’s owner</label>
            <input id="voice-code-input" type="password" autoComplete="off" required value={code} onChange={(e) => setCode(e.target.value)} />
          </form>
        )}
      </div>

      {captions.length > 0 && (
        <div className="voice-captions" tabIndex={0} role="region" aria-label="Captions">
          <ol>
            {captions.map(({ who, text, cut }, i) => (
              <li key={i} data-who={who}>
                <b>{who === 'ai' ? 'Interviewer' : 'You'}</b>
                {text}{cut && <em> (stopped)</em>}
              </li>
            ))}
          </ol>
        </div>
      )}

      {inCall && (
        <footer>
          <button className="voice-btn" aria-pressed={muted} onClick={() => call.mute(!muted)}>{muted ? 'Unmute' : 'Mute'}</button>
          <button className="voice-btn" disabled={phase !== 'live'} onClick={() => call.ask('repeat')}>Repeat question</button>
          <button className="voice-btn" disabled={phase !== 'live'} onClick={() => call.ask('hint')}>Hint</button>
          <button className="voice-btn voice-end" onClick={call.end}>Hang up</button>
        </footer>
      )}
      {action && (
        <footer>
          {needsCode && action[1] === 'start'
            ? <button className="voice-btn voice-main" type="submit" form="voice-code">{action[0]}</button>
            : <button className="voice-btn voice-main" onClick={() => call[action[1]]()}>{action[0]}</button>}
          {hosted && phase === 'ready' && <button className="voice-btn" onClick={call.connectLocal}>Use my Mac instead</button>}
        </footer>
      )}
    </section>
  )
}
