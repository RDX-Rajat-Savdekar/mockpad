import ScorecardView from './ScorecardView'
import '../../styles/rounds.css'

// What everyone except its author sees once a scorecard is shared.
export default function SharedScorecards({ cards }) {
  return (
    <div className="rd" role="region" aria-label="Feedback">
      {cards.map((card) => <ScorecardView key={card.userId} card={card} title={`From ${card.from}`} />)}
      <p className="rd-muted">This is deleted with the room. Save a copy to History, in the room menu, keeps it in this browser.</p>
    </div>
  )
}
