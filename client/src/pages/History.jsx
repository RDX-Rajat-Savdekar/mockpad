import { useState } from 'react'
import { Link } from 'react-router-dom'
import ConfirmDialog from '../components/ConfirmDialog'
import Page from '../components/Page'
import BoardPicture from '../components/rounds/BoardPicture'
import ProjectRecord from '../components/rounds/ProjectRecord'
import ScorecardView from '../components/rounds/ScorecardView'
import { findRound } from '../data/rounds'
import { downloadText } from '../utils/download'
import {
  deleteSession, exportSessions, formatDuration, loadSessions, MIN_FOR_PROGRESS, progressByRound, sessionMarkdown, sessionTitle,
} from '../utils/sessions'
import '../styles/rounds.css'

const formatDate = (time) => new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

export default function History() {
  const [{ sessions, damaged }, setLoaded] = useState(loadSessions)
  const [deleting, setDeleting] = useState(null) // { ids, title, message }

  function confirmDelete() {
    deleting.ids.forEach(deleteSession)
    setDeleting(null)
    setLoaded(loadSessions())
  }

  return (
    <Page title="History">
      <div className="rd rd-page">
        <p className="rd-muted">
          Sessions are kept only in this browser, and clearing its data removes them. A copy is made
          while you work in a room and when you leave it. A room nobody uses for a day is deleted; its copy stays here.
        </p>
        {damaged.length > 0 && (
          <p role="alert" className="rd-error">
            {plural(damaged.length, 'saved session')} could not be read.{' '}
            <button
              className="rd-link"
              onClick={() => setDeleting({ ids: damaged, title: 'Remove unreadable sessions?', message: 'They cannot be opened. Your other sessions stay.' })}
            >
              Remove
            </button>
          </p>
        )}

        {sessions.length === 0 ? (
          <p>No sessions yet. <Link to="/">Start a room</Link>, and what you do in it appears here.</p>
        ) : (
          <>
            <Progress sessions={sessions} />
            <div className="rd-row">
              <h2>{plural(sessions.length, 'session')}</h2>
              <button className="rd-btn" onClick={() => downloadText(exportSessions(sessions), 'mockpad-history.json', 'application/json')}>Export all</button>
              <button
                className="rd-btn"
                onClick={() => setDeleting({ ids: sessions.map((s) => s.id), title: 'Delete all sessions?', message: 'This removes every session from this browser. Export first if you want a copy.' })}
              >
                Delete all
              </button>
            </div>
            <ul className="rd-list">
              {sessions.map((session) => (
                <Session
                  key={session.id}
                  session={session}
                  onDelete={() => setDeleting({ ids: [session.id], title: 'Delete this session?', message: 'Its code, notes and scorecards are removed from this browser.' })}
                />
              ))}
            </ul>
          </>
        )}
      </div>
      {deleting && (
        <ConfirmDialog title={deleting.title} message={deleting.message} confirmLabel="Delete" onConfirm={confirmDelete} onCancel={() => setDeleting(null)} />
      )}
    </Page>
  )
}

function Session({ session, onDelete }) {
  const { label } = findRound(session.round)
  const title = sessionTitle(session)
  return (
    <li>
      <details>
        <summary>
          <strong>{title ?? `${label}, no question`}</strong>{' '}
          <span className="rd-muted">
            {[formatDate(session.savedAt), title && label, session.role, formatDuration(session.timeMs)].filter(Boolean).join(' · ')}
          </span>
        </summary>
        <div className="rd-stack">
          {session.scorecards.length === 0 && <p className="rd-muted">No scorecard was shared.</p>}
          {session.scorecards.map((card, i) => (
            <ScorecardView
              key={i}
              card={card}
              title={`${findRound(card.round).label} scorecard from ${card.mine ? 'you' : card.from}${card.shared ? '' : ', not shared'}`}
            />
          ))}
          {session.requirements.trim() && <div><h3>Requirements</h3><p className="rd-text">{session.requirements}</p></div>}
          {session.estimates.trim() && <div><h3>Estimates</h3><p className="rd-text">{session.estimates}</p></div>}
          {session.notes.map(({ name, text }, i) => <div key={i}><h3>{name === 'You' ? 'Your notes' : `Notes from ${name}`}</h3><p className="rd-text">{text}</p></div>)}
          {session.board.length > 0 && <div><h3>Whiteboard</h3><BoardPicture board={session.board} /></div>}
          {session.boardLeftOut && <p className="rd-muted">The whiteboard was too large to keep.</p>}
          {session.project && <ProjectRecord project={session.project} />}
          {session.code.trim() && <div><h3>Final code</h3><pre tabIndex={0}>{session.code}</pre></div>}
          <div className="rd-row">
            <button className="rd-btn" onClick={() => downloadText(sessionMarkdown(session), 'mockpad-session.md', 'text/markdown')}>Download</button>
            <button className="rd-btn" onClick={onDelete}>Delete</button>
          </div>
        </div>
      </details>
    </li>
  )
}

function Progress({ sessions }) {
  const rounds = progressByRound(sessions)
  const ready = rounds.filter((round) => round.skills.length > 0)
  const waiting = rounds.filter((round) => !round.skills.length)

  return (
    <section className="rd-stack">
      <h2>Progress</h2>
      {ready.map((round) => (
        <table key={round.id} className="progress">
          <caption>{round.label}, {round.count} scored sessions</caption>
          <thead><tr><th scope="col">Skill</th><th scope="col">Scores out of 4, oldest first</th></tr></thead>
          <tbody>
            {round.skills.map((skill) => (
              <tr key={skill.id}><th scope="row">{skill.label}</th><td>{skill.scores.slice(-8).join(', ')}</td></tr>
            ))}
          </tbody>
        </table>
      ))}
      <p className="rd-muted">
        {rounds.length === 0
          ? `Scores appear here after interviewers share ${MIN_FOR_PROGRESS} scorecards with you for the same round.`
          : waiting.length > 0 && `Not enough to compare yet: ${waiting.map((r) => `${r.label} (${r.count} of ${MIN_FOR_PROGRESS})`).join(', ')}.`}
      </p>
    </section>
  )
}
