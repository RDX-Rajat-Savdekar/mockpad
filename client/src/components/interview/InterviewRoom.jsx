import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { formatClock } from '../../utils/interviewClock'
import { PRESETS, presetOf, tourSeen, wantsTour } from '../../utils/interviewSettings'
import ErrorBoundary from '../ErrorBoundary'
import PlainText from '../question/PlainText'
import Assistant, { HoppingBubble } from './Assistant'
import Board from './Board'
import Comments from './Comments'
import HelpDialog from './HelpDialog'
import MarkedText from './MarkedText'
import { ViewFields } from './SettingFields'
import Tour from './Tour'
import Transcript from './Transcript'

const CodePad = lazy(() => import('./CodePad'))
const Sketch = lazy(() => import('./Sketch'))

function Clock({ call }) {
  const [text, setText] = useState('0:00')
  useEffect(() => {
    const timer = setInterval(() => setText(formatClock(call.clockNow())), 250)
    return () => clearInterval(timer)
  }, [call])
  return <span className="iv-clock" role="timer" aria-label="Interview time">{text}</span>
}

function ViewMenu({ settings, onChange, onTour }) {
  const ref = useRef(null)
  const preset = PRESETS.find(({ id }) => id === presetOf(settings))
  return (
    <>
      <button type="button" data-click="view" popoverTarget="iv-view">View: {preset?.label ?? 'Custom'}</button>
      <div ref={ref} id="iv-view" popover="auto" className="iv-view">
        <div className="iv-view-presets" role="group" aria-label="Presets">
          {PRESETS.map(({ id, label, set }) => (
            // How long the interviewer waits was settled when the call began.
            <button key={id} type="button" aria-pressed={id === preset?.id} onClick={() => onChange({ ...settings, ...set })}>{label}</button>
          ))}
        </div>
        <ViewFields settings={settings} onChange={onChange} />
        <button
          type="button"
          onClick={() => {
            ref.current.hidePopover()
            onTour()
          }}
        >
          Show me around
        </button>
      </div>
    </>
  )
}

// The last two sentences of each, so captions never cover the work.
const lastWords = (text) => (text.match(/[^.?!]+[.?!]*/g) ?? [text]).slice(-2).join('').trim()

function Work({ state, call }) {
  const { round, question, pad } = state
  const comments = state.comments.filter((c) => c.on === 'code' && pad.includes(c.quote))
  const quotes = comments.map((c) => c.quote)
  if (round.id === 'design') {
    return (
      <Suspense fallback={<p className="iv-quiet">Loading the drawing board…</p>}>
        <Sketch marks={state.comments.filter((c) => c.on === 'drawing').slice(-3)} onChange={call.drew} onPicture={call.onPicture} onDismiss={call.dismiss} />
      </Suspense>
    )
  }
  return (
    <>
      <h2 className="iv-pad-name">{round.pad}</h2>
      {round.id === 'coding'
        ? (
          <Suspense fallback={<p className="iv-quiet">Loading the editor…</p>}>
            <CodePad language={question.language} start={question.starter ?? ''} quotes={quotes} onChange={(text) => call.write('pad', text)} />
          </Suspense>
        )
        : <MarkedText label={round.pad} value={pad} quotes={quotes} onChange={(text) => call.write('pad', text)} />}
      <Comments label="Comments on your work" comments={comments} onDismiss={call.dismiss} />
    </>
  )
}

export default function InterviewRoom({ state, call, settings, onSettings }) {
  const ref = useRef(null)
  const [tour, setTour] = useState(wantsTour)
  const { round, question, turns, mode } = state
  const cards = state.cards.filter((c) => c.mode === 'interview')
  const talk = turns.interview.filter((t) => t.text)
  const asked = talk.findLast((t) => t.who === 'interviewer')
  const chat = settings.transcript === 'chat'
  // In the conversation only where there is one to be in.
  const place = settings.board === 'chat' && !chat ? 'beside' : settings.board
  const board = (
    <Board place={place} cards={cards} drawing={state.drawing} notes={state.notes} comments={state.comments.filter((c) => c.on === 'notes')} call={call} />
  )

  // Written straight to the element: 60 changes a second would redraw everything.
  useEffect(() => {
    const node = ref.current
    let hear = 0
    let frame = requestAnimationFrame(function draw() {
      hear = Math.max(call.hearing(), hear * 0.86)
      node.style.setProperty('--level', call.level().toFixed(2))
      node.style.setProperty('--hear', hear.toFixed(2))
      frame = requestAnimationFrame(draw)
    })
    return () => cancelAnimationFrame(frame)
  }, [call])

  useEffect(() => {
    const warn = (event) => event.preventDefault()
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [])

  // The interviewer hangs up sooner while the page is behind another tab.
  useEffect(() => {
    const tell = () => call.away(document.hidden)
    document.addEventListener('visibilitychange', tell)
    return () => document.removeEventListener('visibilitychange', tell)
  }, [call])

  // The interviewer waits for the tour, so it talks over nobody and costs nothing yet.
  useEffect(() => { if (!tour) call.begin() }, [tour, call])

  function changeSettings(next) {
    if (next.autoDraw !== settings.autoDraw) call.setAutoDraw(next.autoDraw)
    onSettings(next)
  }

  return (
    <div ref={ref} className="iv-room">
      <header>
        <h1>{round.label}</h1>
        <Clock call={call} />
        <ViewMenu settings={settings} onChange={changeSettings} onTour={() => setTour('again')} />
        <button type="button" data-click="end_interview" onClick={call.end}>End</button>
      </header>
      {state.state === 'lost' && (
        <p role="alert" className="iv-notice">The voice connection could not be brought back. What was said is still here. <button type="button" onClick={call.reconnect}>Try again</button></p>
      )}
      {state.state === 'resting' && (
        <p role="status" className="iv-notice">Paused because it was quiet. The microphone is not sent and everything is still here. <button type="button" onClick={call.reconnect}>Continue</button></p>
      )}
      {state.notice && mode === 'interview' && <p role="alert" className="iv-notice">{state.notice}</p>}
      {settings.banner && asked && <p className="iv-banner"><span>Current question</span>{asked.text}</p>}

      <main data-round={round.id}>
        <section className="iv-work" aria-label="Your work">
          <div className="iv-question" tabIndex={0} role="region" aria-label="Question">
            {question.id && <b>{question.title}</b>}
            <p><PlainText text={question.text} /></p>
          </div>
          <ErrorBoundary fallback={<p role="alert" className="iv-quiet">This part could not be loaded. The interview goes on: write in the notes on the board instead.</p>}><Work state={state} call={call} /></ErrorBoundary>
          {place === 'under' && board}
          {settings.transcript === 'captions' && (
            <div className="iv-captions">
              {talk.slice(-2).map((t) => <p key={t.id} data-who={t.who}>{lastWords(t.text)}</p>)}
            </div>
          )}
        </section>
        {place === 'beside' && board}
        {chat && (
          <aside>
            <h2>Transcript</h2>
            <Transcript turns={turns.interview} notes={settings.liveNotes ? state.observed : []} cards={place === 'chat' ? cards : []} onExplain={() => call.press('about')} empty="What you both say appears here." />
            {place === 'chat' && board}
          </aside>
        )}
        {place === 'float' && board}
      </main>

      <footer>
        <Assistant state={state.state} muted={state.muted} />
        <button type="button" aria-pressed={state.muted} onClick={() => call.mute(!state.muted)}>{state.muted ? 'Unmute' : 'Mute'}</button>
        <button type="button" onClick={() => call.press('repeat')}>Repeat</button>
        <button type="button" data-click="hint" onClick={() => call.press('hint')}>Hint</button>
        <button type="button" data-click="pause_and_ask" className="iv-main" onClick={call.pause}>Pause and ask</button>
      </footer>
      {settings.hops && mode === 'interview' && <HoppingBubble state={state.state} />}
      {tour && (
        <Tour
          again={tour === 'again'}
          onDone={() => {
            tourSeen()
            setTour(false)
          }}
        />
      )}
      {mode === 'help' && <HelpDialog state={state} settings={settings} call={call} />}
    </div>
  )
}
