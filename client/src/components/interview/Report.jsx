import { useEffect, useRef } from 'react'
import { formatClock } from '../../utils/interviewClock'
import PlainText from '../question/PlainText'
import Card from './Card'
import Diagram from './Diagram'
import { Note } from './Transcript'

const NAMES = { you: 'You', interviewer: 'Interviewer', helper: 'Helper' }
const TONES = { good: 'Went well', gap: 'To work on', plain: '' }
const TOLD = {
  coding: ['The method you described', 'A stronger method'],
  design: ['The design you described', 'The same design, with the gaps filled'],
  behavioral: ['The story you told', 'The same story, told stronger'],
}

const Section = ({ title, children, className }) => <section className={className}><h2>{title}</h2>{children}</section>

function Facts({ report }) {
  const answers = report.turns.filter((t) => t.who === 'you').length
  const facts = [
    [formatClock(report.ms), 'on the clock'],
    [answers, answers === 1 ? 'answer' : 'answers'],
    [report.pauses.length, report.pauses.length === 1 ? 'pause' : 'pauses'],
  ]
  return <dl className="iv-facts">{facts.map(([value, name]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
}

// The moments the AI picked, with the pauses between them, in the order they happened.
function Timeline({ moments, pauses }) {
  const all = [
    ...moments.map((m) => ({ ...m, label: TONES[m.tone] })),
    ...pauses.map(({ at, talk }) => ({ at, tone: 'pause', label: 'Pause', title: 'You paused to ask', what: talk.find((t) => t.who === 'you')?.text ?? '' })),
  ].sort((a, b) => a.at - b.at)
  return (
    <ol className="iv-timeline">
      {all.map(({ at, tone, label, title, what }, i) => (
        <li key={i} data-tone={tone}>
          <time>{formatClock(at)}</time>
          <div>
            <h3>{title}{label && <span>{label}</span>}</h3>
            {what && <p>{what}</p>}
          </div>
        </li>
      ))}
    </ol>
  )
}

function Points({ title, points, tone }) {
  if (!points.length) return null
  return (
    <div data-tone={tone}>
      <h3>{title}</h3>
      <ul>
        {points.map(({ point, quote, how }) => (
          <li key={point}>
            {point}
            {quote && <q>{quote}</q>}
            {how && <p>{how}</p>}
          </li>
        ))}
      </ul>
    </div>
  )
}

function CommentList({ comments }) {
  if (!comments.length) return null
  return <ul className="iv-comment-list">{comments.map(({ quote, label, text }) => <li key={text}>{(quote || label) && <q>{(quote || label).trim()}</q>} {text}</li>)}</ul>
}

// Each answer that got a note, beside the question it was for.
function answersWithNotes({ turns, observed }) {
  return observed.flatMap((note) => {
    const at = turns.findIndex((t) => t.id === note.id)
    return at < 0 ? [] : [{ note, answer: turns[at], question: turns.slice(0, at).findLast((t) => t.who === 'interviewer') }]
  })
}

// Everything from one interview on one page, made to be saved as a PDF.
export default function Report({ report, onLeave }) {
  const headingRef = useRef(null)
  useEffect(() => { headingRef.current.focus() }, [])
  const { round, review, pictures, waiting, comments } = report
  const day = new Date(report.startedAt)
  const said = report.turns.some((t) => t.who === 'you')
  const about = (on) => comments.filter((c) => c.on === on)
  const notes = answersWithNotes(report)
  const [toldTitle, betterTitle] = TOLD[round.id]
  // The final diagram stands at the top already, so the board shows the other pictures.
  const cards = report.cards.filter(({ card }) => !(pictures?.told && card.kind === 'diagram' && card.layout === pictures.told.layout))

  function save() {
    const title = document.title
    // The browser offers the page's title as the file's name.
    document.title = `${round.label} interview ${day.toLocaleDateString('en-CA')}`
    window.print()
    document.title = title
  }

  return (
    <div className="iv-report">
      <div className="iv-report-bar">
        <button type="button" onClick={onLeave}>Start another</button>
        <button type="button" data-click="save_pdf" className="iv-main" disabled={waiting} onClick={save}>{waiting ? 'Writing the review…' : 'Save as PDF'}</button>
      </div>
      <article>
        <header>
          <h1 ref={headingRef} tabIndex={-1}>{round.label} interview</h1>
          <p className="iv-quiet">{day.toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' })}</p>
          <Facts report={report} />
          {report.message && <p className="iv-quiet">{report.message}</p>}
        </header>
        <Section title="The question">{report.questionTitle && <h3>{report.questionTitle}</h3>}<p className="iv-asked"><PlainText text={report.question} /></p></Section>

        {waiting && <Section title="How it went"><p role="status" className="iv-quiet">Writing the review and drawing your interview. This takes about ten seconds.</p></Section>}
        {!waiting && !review && said && <Section title="How it went"><p className="iv-quiet">There is no written review this time. Everything else is below.</p></Section>}
        {review && (
          <Section title="How it went">
            <p>{review.summary}</p>
            <div className="iv-points">
              <Points tone="good" title="What worked" points={review.strong} />
              <Points tone="gap" title="What would help most" points={review.improve} />
            </div>
          </Section>
        )}
        {pictures?.moments.length > 0 && <Section title="Timeline"><Timeline moments={pictures.moments} pauses={report.pauses} /></Section>}
        {(pictures?.told || pictures?.better) && (
          <Section title="Then and next time">
            <div className="iv-compare">
              {pictures.told && <figure><figcaption>{toldTitle}</figcaption><Diagram diagram={pictures.told} look="paper" /></figure>}
              {pictures.better && <figure><figcaption>{betterTitle}</figcaption><Diagram diagram={pictures.better} look="paper" /></figure>}
            </div>
            <p className="iv-quiet">Purple parts were added or changed. Yellow parts are still open.</p>
          </Section>
        )}
        {review?.next.length > 0 && <Section title="Practise next"><ol className="iv-next">{review.next.map((text) => <li key={text}>{text}</li>)}</ol></Section>}

        {notes.length > 0 && (
          <Section title="Your answers, as the interviewer noted them">
            {notes.map(({ note, answer, question }) => (
              <div key={note.id} className="iv-answer">
                <h3><time>{formatClock(answer.at)}</time> {question?.text ?? 'Your first words'}</h3>
                <Note note={note} />
              </div>
            ))}
          </Section>
        )}
        {report.picture && <Section title="Your drawing"><img src={report.picture} alt="The drawing from the interview" /><CommentList comments={about('drawing')} /></Section>}
        {report.pad && <Section title={round.pad}><pre data-plain={round.id !== 'coding' || undefined}>{report.pad}</pre><CommentList comments={about('code')} /></Section>}
        {report.notes && <Section title="Your notes"><pre data-plain>{report.notes}</pre><CommentList comments={about('notes')} /></Section>}
        {cards.length > 0 && <Section title="On the board"><div className="iv-report-cards">{cards.map(({ id, card }) => <Card key={id} card={card} paper />)}</div></Section>}
        {report.pauses.length > 0 && (
          <Section title="When you paused">
            {report.pauses.map(({ at, talk }, i) => (
              <div key={i}>
                <h3>Pause {i + 1}, at {formatClock(at)}</h3>
                {talk.length ? talk.map((t) => <p key={t.id} className="iv-said" data-who={t.who}><b>{NAMES[t.who]}</b> {t.text}</p>) : <p className="iv-quiet">Nothing was said.</p>}
              </div>
            ))}
          </Section>
        )}
        <Section title="The whole conversation">
          {report.turns.map((t) => <p key={t.id} className="iv-said" data-who={t.who}><b>{NAMES[t.who]}, {formatClock(t.at)}</b> {t.text}</p>)}
        </Section>
      </article>
    </div>
  )
}
