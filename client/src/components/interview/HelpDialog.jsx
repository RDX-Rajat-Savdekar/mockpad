import { useEffect, useRef } from 'react'
import Assistant from './Assistant'
import Board from './Board'
import Transcript from './Transcript'

const QUESTIONS = [['wrong', 'What went wrong?'], ['next', 'What should I do next?'], ['explain', 'Explain the idea']]

// The paused interview: a private talk with the helper, over everything else.
export default function HelpDialog({ state, settings, call }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.showModal() }, [])
  const inChat = settings.board === 'chat'
  const cards = state.cards.filter((c) => c.mode === 'help')
  const notes = state.comments.filter((c) => c.on === 'notes')

  return (
    <dialog
      ref={ref}
      className="iv-help"
      aria-labelledby="iv-help-title"
      data-board={inChat ? 'chat' : undefined}
      onCancel={(e) => { e.preventDefault(); call.resume() }}
    >
      <header>
        <div>
          <h2 id="iv-help-title">Interview paused</h2>
          <p>The clock is stopped. Ask anything out loud. Nothing here counts.</p>
        </div>
        <Assistant state={state.state} muted={state.muted} />
      </header>
      {state.state === 'resting' && (
        <p role="status" className="iv-notice">The helper hung up because it was quiet. <button type="button" onClick={call.reconnect}>Bring the helper back</button></p>
      )}
      {state.notice && <p role="alert" className="iv-notice">{state.notice}</p>}
      <div className="iv-help-body">
        <Board place={inChat ? 'chat' : 'help'} cards={cards} drawing={state.drawing} notes={state.notes} comments={notes} call={call} />
        <section>
          <details open={settings.transcript === 'hidden'}>
            <summary>The interview so far, with the interviewer’s notes</summary>
            <Transcript turns={state.turns.interview} notes={state.observed} empty="Nothing was said yet." />
          </details>
          <h3>You and the helper</h3>
          <Transcript turns={state.turns.help} cards={inChat ? cards : []} onExplain={() => call.press('about')} timed={false} empty="Ask out loud, or press a question below." />
        </section>
      </div>
      <div className="iv-help-ask">
        {QUESTIONS.map(([name, label]) => <button key={name} type="button" onClick={() => call.press(name)}>{label}</button>)}
      </div>
      <footer>
        <button type="button" aria-pressed={state.muted} onClick={() => call.mute(!state.muted)}>{state.muted ? 'Unmute' : 'Mute'}</button>
        <button type="button" onClick={() => call.resume(true)}>Answer that question again</button>
        <button type="button" className="iv-main" onClick={() => call.resume()}>Carry on</button>
      </footer>
    </dialog>
  )
}
