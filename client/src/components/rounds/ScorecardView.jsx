import { SCORE_WORDS } from '../../data/rounds/scorecards'
import { findRound } from '../../data/rounds'

export default function ScorecardView({ card, title }) {
  const round = findRound(card.round)
  return (
    <section>
      <h3>{title}</h3>
      <ul className="rd-scores">
        {round.scorecard.map(({ id, label, levels }) => {
          const score = card.scores[id]
          return (
            <li key={id}>
              {score ? <b>{score} of 4</b> : <i>Not scored</i>}
              {label}
              {score && <small>{SCORE_WORDS[score - 1]}: {levels[score - 1]}</small>}
            </li>
          )
        })}
      </ul>
      <dl>
        {card.strengths && <><dt>Strengths</dt><dd className="rd-text">{card.strengths}</dd></>}
        {card.workOn && <><dt>One thing to work on</dt><dd className="rd-text">{card.workOn}</dd></>}
      </dl>
    </section>
  )
}
