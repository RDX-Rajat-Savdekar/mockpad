import { lazy, Suspense, useRef, useState } from 'react'
import { useBubblePosition } from '../../hooks/useBubblePosition'
import './VoiceBubble.css'

// Caught here because a failed download would otherwise replace the whole room with the error page.
const VoicePanel = lazy(() => import('./VoicePanel').catch(() => ({ default: LoadFailed })))

function LoadFailed({ open }) {
  return open && <p role="alert" className="voice-load-failed">The interviewer could not be loaded. Check your connection, then refresh the page.</p>
}

const LABELS = {
  idle: 'AI interviewer',
  starting: 'AI interviewer, joining',
  listening: 'AI interviewer, listening',
  thinking: 'AI interviewer, thinking',
  speaking: 'AI interviewer, speaking',
  muted: 'AI interviewer, you are muted',
  problem: 'AI interviewer, needs attention',
}

// The picture is always there; a call draws its state on top of it.
function Icon({ status }) {
  if (status === 'idle' || status === 'problem') return null
  if (status === 'thinking' || status === 'starting') {
    return <span className="voice-dots"><i /><i /><i /></span>
  }
  if (status === 'listening' || status === 'muted') {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
        {status === 'muted' && <path d="M4 4l16 16" />}
      </svg>
    )
  }
  return <span className="voice-bars"><i /><i /><i /><i /><i /></span>
}

// `room` is what the interviewer may know. useVoiceCall lists it.
export default function VoiceBubble({ open, onOpenChange, room }) {
  const [used, setUsed] = useState(false) // the panel stays mounted once opened, so a call outlives it
  if (open && !used) setUsed(true)
  const [status, setStatus] = useState('idle')
  const bubbleRef = useRef(null)
  const { place, drag, wasDragged, handlers } = useBubblePosition()

  function handleClick() {
    if (wasDragged()) return
    onOpenChange(!open)
  }

  function handleClose() {
    onOpenChange(false)
    bubbleRef.current.focus()
  }

  return (
    <div className="voice-rail" data-side={place.side} data-half={place.y > 0.5 ? 'lower' : 'upper'} style={{ '--y': place.y }}>
      <button
        ref={bubbleRef}
        className="voice-bubble"
        data-status={status}
        data-dragging={drag ? '' : undefined}
        style={drag ? { '--drag-x': `${drag.x}px`, '--drag-y': `${drag.y}px` } : undefined}
        aria-label={LABELS[status]}
        aria-expanded={open}
        title={`${LABELS[status]}. Drag it or use the arrow keys to move it.`}
        onClick={handleClick}
        {...handlers}
      >
        <img className="voice-face" src="/assistant-avatar.jpg" alt="" draggable={false} />
        <Icon status={status} />
      </button>
      {used && (
        <Suspense fallback={null}>
          <VoicePanel
            open={open && !drag}
            onClose={handleClose}
            onStatus={setStatus}
            bubbleRef={bubbleRef}
            room={room}
          />
        </Suspense>
      )}
    </div>
  )
}
