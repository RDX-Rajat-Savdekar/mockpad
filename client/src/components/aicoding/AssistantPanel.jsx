import { useEffect, useRef, useState } from 'react'
import PlainText from '../question/PlainText'
import { MAX_QUESTION_CHARS, decideEdit, isTestFile, placeEdit } from './round'
import { diffLines, parseReply } from './reply'

export default function AssistantPanel({ doc, me, round, files, log, assistant, canEdit, isInterviewer, isPresent }) {
  const { service, asking } = assistant
  const messages = log.filter((entry) => entry.type === 'question' || entry.type === 'reply')
  const decisions = log.filter((entry) => entry.type === 'decision')
  const isOpen = round.project.kind === 'open'
  const isWriting = (entry) => entry.status === 'writing' && isPresent(entry.client)
  const someoneElse = !asking && messages.some(isWriting)

  // Follow the conversation, unless the reader has scrolled up.
  const listRef = useRef(null)
  const atEnd = useRef(true)
  const length = messages.reduce((sum, m) => sum + m.text.length + 1, 0)
  useEffect(() => {
    if (atEnd.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [length])

  return (
    <div className="ai-assistant">
      <div
        ref={listRef}
        className="ai-messages"
        tabIndex={0}
        role="log"
        aria-label="Conversation with the assistant"
        onScroll={({ target }) => { atEnd.current = target.scrollHeight - target.scrollTop - target.clientHeight < 40 }}
      >
        {messages.length === 0 && (
          <p className="ai-muted">
            Ask about the code, an approach or a failing test. {isOpen ? 'You can also ask for a change, then accept or reject it.' : 'The assistant suggests; you make every change yourself.'}{' '}
            Everyone in the room sees the conversation. Each question sends the project files, the task and the last test result.
          </p>
        )}
        {messages.map((entry) => (entry.type === 'question' ? (
          <div key={entry.id} className="ai-message">
            <h3>{entry.name}</h3>
            <p className="ai-text">{entry.text}</p>
          </div>
        ) : (
          <Reply
            key={entry.id}
            {...{ entry, isOpen, files, canEdit }}
            writing={isWriting(entry)}
            decisions={decisions.filter((d) => d.replyId === entry.id)}
            onDecide={(index, edit, accepted) => decideEdit(doc, { replyId: entry.id, index, edit, accepted }, me)}
          />
        )))}
      </div>
      <Service {...{ service, isInterviewer }} check={assistant.check} unlock={assistant.unlock} />
      {service.state === 'ready' && canEdit && (
        <Composer
          asking={asking}
          blocked={someoneElse}
          onAsk={(question) => {
            atEnd.current = true
            assistant.ask(question, round, log)
          }}
          onStop={assistant.stop}
        />
      )}
      {service.state === 'ready' && !canEdit && <p className="ai-service">Viewers can read the conversation but not ask.</p>}
    </div>
  )
}

function Service({ service, isInterviewer, check, unlock }) {
  const [code, setCode] = useState('')
  const [problem, setProblem] = useState(null)
  const [busy, setBusy] = useState(false)

  if (service.state === 'checking') return <p className="ai-service">Checking whether an assistant is available…</p>
  if (service.state === 'off') {
    return <p className="ai-service"><b>The assistant is off.</b> None is set up on this server. The files, tests and steps all work without it.</p>
  }
  if (service.state === 'unreachable') {
    return (
      <div className="ai-service">
        <p>The server did not answer, so the assistant is not available. Everything else still works.</p>
        <button className="ai-button" onClick={check}>Try again</button>
      </div>
    )
  }
  if (service.state !== 'locked') return null
  if (!isInterviewer) return <p className="ai-service">The assistant is locked. The interviewer can unlock it with an access code.</p>

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    const error = await unlock(code)
    setBusy(false)
    setProblem(error)
    if (!error) setCode('')
  }
  return (
    <form className="ai-service" onSubmit={submit}>
      <label htmlFor="ai-code">Access code for the assistant</label>
      <p className="ai-muted">Each question costs money, so the person who runs this site gives out the code. It unlocks this room only, and nobody else here sees it.</p>
      <div className="ai-row">
        <input id="ai-code" type="password" autoComplete="off" value={code} aria-invalid={Boolean(problem)} onChange={(e) => setCode(e.target.value)} />
        <button className="ai-button ai-button-primary" disabled={busy || !code}>{busy ? 'Checking…' : 'Unlock'}</button>
      </div>
      {problem && <p role="alert" className="ai-error">{problem}</p>}
    </form>
  )
}

function Composer({ asking, blocked, onAsk, onStop }) {
  const [question, setQuestion] = useState('')
  const canSend = question.trim() && !asking && !blocked

  function send(e) {
    e.preventDefault()
    if (!canSend) return
    onAsk(question.trim())
    setQuestion('')
  }
  return (
    <form className="ai-composer" onSubmit={send}>
      <textarea
        aria-label="Question for the assistant"
        placeholder="Ask the assistant. Enter sends, Shift+Enter adds a line."
        rows={3}
        maxLength={MAX_QUESTION_CHARS}
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) send(e) }}
      />
      <div className="ai-row">
        <span className="ai-muted">{blocked ? 'Someone else is waiting for an answer.' : ''}</span>
        {asking
          ? <button type="button" className="ai-button ai-button-stop" onClick={onStop}>Stop</button>
          : <button className="ai-button ai-button-primary" disabled={!canSend}>Ask</button>}
      </div>
    </form>
  )
}

const ENDINGS = {
  cut: 'The answer reached its length limit.',
  stopped: 'Stopped.',
}

function Reply({ entry, writing, isOpen, files, canEdit, decisions, onDecide }) {
  const parts = parseReply(entry.text, isOpen)
  const hasCode = parts.some((part) => part.type === 'code')
  const decisionOn = (index) => decisions.find((d) => d.replyId === entry.id && d.index === index)
  const ending = entry.status === 'writing' && !writing
    ? 'The answer stopped because the person who asked left.'
    : ENDINGS[entry.status]

  return (
    <div className="ai-message ai-reply">
      <h3><img className="ai-avatar" src="/assistant-avatar.jpg" alt="" />Assistant</h3>
      {parts.map((part, i) => {
        if (part.type === 'text') return <p key={i} className="ai-text"><PlainText text={part.text} /></p>
        if (part.type === 'code') return <pre key={i} tabIndex={0}>{part.text}</pre>
        if (part.type === 'writing') return <p key={i} className="ai-muted">{writing ? `Writing an edit to ${part.path || 'a file'}…` : 'This edit is not complete.'}</p>
        return (
          <Edit key={i} edit={part} decision={decisionOn(i)} files={files} canDecide={canEdit && !writing} onDecide={(accepted) => onDecide(i, part, accepted)} />
        )
      })}
      {writing && <p className="ai-muted" role="status">{entry.text ? 'Writing…' : 'Thinking…'}</p>}
      {ending && <p className="ai-muted">{ending}</p>}
      {entry.status === 'failed' && <p className="ai-error">{entry.error}</p>}
      {!isOpen && hasCode && !writing && (
        <Decision
          decision={decisionOn(0)}
          canDecide={canEdit}
          labels={['I used this', 'I did not use this']}
          results={['Used', 'Not used']}
          onDecide={(accepted) => onDecide(0, null, accepted)}
        />
      )}
    </div>
  )
}

function Edit({ edit, decision, files, canDecide, onDecide }) {
  const place = decision ? {} : placeEdit(files, edit)
  return (
    <div className="ai-edit">
      <div className="ai-edit-head">
        <b>{edit.path || 'Unknown file'}</b>
        <span className="ai-muted">{place.isNew ? 'new file' : place.line ? `line ${place.line}` : ''}</span>
      </div>
      <pre tabIndex={0}>
        {diffLines(edit.search, edit.replace).map(({ sign, text }, i) => (
          <span key={i} className="ai-diff-line" data-sign={sign}>{sign} {text}{'\n'}</span>
        ))}
      </pre>
      {isTestFile(edit.path) && !decision && <p className="ai-warning">This changes a test, not the program.</p>}
      {place.problem && <p className="ai-warning">{place.problem}</p>}
      <Decision
        decision={decision}
        canDecide={canDecide}
        canAccept={!place.problem}
        labels={['Accept', 'Reject']}
        results={['Accepted', 'Rejected']}
        onDecide={onDecide}
      />
    </div>
  )
}

function Decision({ decision, canDecide, canAccept = true, labels, results, onDecide }) {
  if (decision) return <p className="ai-decision" data-accepted={decision.accepted === true}>{results[decision.accepted ? 0 : 1]} by {decision.name}</p>
  if (!canDecide) return null
  return (
    <div className="ai-row ai-decide">
      <button className="ai-button ai-button-primary" disabled={!canAccept} onClick={() => onDecide(true)}>{labels[0]}</button>
      <button className="ai-button" onClick={() => onDecide(false)}>{labels[1]}</button>
    </div>
  )
}
