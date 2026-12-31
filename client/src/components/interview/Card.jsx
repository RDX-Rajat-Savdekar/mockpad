import { useEffect, useState } from 'react'
import Demo from './Demo'
import Diagram from './Diagram'

const FRAME_MS = 2600

function Code({ code, marks }) {
  return (
    <pre className="iv-code">
      {code.split('\n').map((line, i) => (
        <span key={i} data-marked={marks.includes(i + 1) || undefined}><i>{i + 1}</i>{line || ' '}{'\n'}</span>
      ))}
    </pre>
  )
}

function Rows({ rows }) {
  return rows.map(({ name, cells, marks }, r) => (
    <div key={r} className="iv-row">
      <b>{name}</b>
      <div>
        {/* A new value gets a new element, so it drops in. */}
        {cells.map((value, c) => <span key={`${c} ${value}`} className="iv-cell" data-marked={marks.includes(c) || undefined}>{value}</span>)}
      </div>
    </div>
  ))
}

// One tiny example, played like a short film.
function Steps({ frames }) {
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(frames.length > 1)
  const last = frames.length - 1
  const running = playing && at < last
  useEffect(() => {
    if (!running) return undefined
    const timer = setTimeout(() => setAt(at + 1), FRAME_MS)
    return () => clearTimeout(timer)
  }, [running, at])

  function step(by) {
    setPlaying(false)
    setAt(Math.min(last, Math.max(0, at + by)))
  }
  function play() {
    if (at === last) setAt(0)
    setPlaying(!running)
  }
  return (
    <div className="iv-steps">
      <Rows rows={frames[at].rows} />
      <p>{frames[at].say}</p>
      <div className="iv-player">
        <button type="button" aria-label="Step back" onClick={() => step(-1)}>‹</button>
        <button type="button" onClick={play}>{running ? 'Stop' : at === last ? 'Play again' : 'Play'}</button>
        <button type="button" aria-label="Step forward" onClick={() => step(1)}>›</button>
        <span>{at + 1} of {frames.length}</span>
      </div>
    </div>
  )
}

function Body({ card, paper }) {
  switch (card.kind) {
    case 'code': return <Code {...card} />
    case 'diagram': return <Diagram diagram={card} look={paper ? 'paper' : 'screen'} />
    case 'list': return <ul className="iv-list">{card.items.map((item, i) => <li key={i}>{item}</li>)}</ul>
    case 'demo': return <Demo html={card.html} title={card.title} look={paper ? 'paper' : 'screen'} />
    case 'table':
      return (
        <div className="iv-table">
          <table>
            <thead><tr>{card.columns.map((column, i) => <th key={i} scope="col">{column}</th>)}</tr></thead>
            <tbody>{card.cells.map((row, r) => <tr key={r}>{row.map((cell, c) => <td key={c}>{cell}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )
    case 'steps':
      if (!paper) return <Steps frames={card.frames} />
      return <ol className="iv-print-steps">{card.frames.map((frame, i) => <li key={i}><p>{frame.say}</p><Rows rows={frame.rows} /></li>)}</ol>
    default: return null
  }
}

// On paper nothing can play, so every step is shown.
export default function Card({ card, onExplain, paper = false }) {
  const Title = paper ? 'h4' : 'h3'
  return (
    <article className="iv-card">
      <header>
        <Title>{card.title}</Title>
        {onExplain && <button type="button" onClick={onExplain}>Explain this</button>}
      </header>
      <Body key={card.kind === 'steps' ? JSON.stringify(card.frames[0]) : card.kind} card={card} paper={paper} />
      {card.note && <p className="iv-quiet">{card.note}</p>}
    </article>
  )
}
