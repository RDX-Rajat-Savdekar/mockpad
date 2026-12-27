import { INTERVIEW_TYPES, LANGUAGES, ROLES } from '../../data/roomOptions'
import Icon from './Icon'
import PeopleButton from './PeopleButton'

function StatusSelect({ label, value, options, onChange }) {
  return (
    <label className="status-field">
      <span className="status-label">{label}</span>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {Object.entries(options).map(([id, option]) => <option key={id} value={id}>{option.label}</option>)}
      </select>
    </label>
  )
}

function connectionWords(status, synced) {
  if (status === 'disconnected') return 'Disconnected'
  if (status === 'connecting') return 'Reconnecting…'
  return synced ? 'Connected' : 'Syncing…'
}

export default function StatusBar({
  status, synced, people, role, onRole, onSwap, round, chosen, onSaveCopy, interviewType, onType, language, onLanguage,
}) {
  return (
    <footer className="status-bar">
      <span role="status" className="status-connection" data-status={status}>
        <span className="status-light" />{connectionWords(status, synced)}
      </span>
      <PeopleButton id="people-from-status" people={people} className="status-button">
        <Icon name="people" size={14} />{people.length} {people.length === 1 ? 'person' : 'people'}
      </PeopleButton>
      <StatusSelect label="Your role" value={role} options={ROLES} onChange={onRole} />
      <button className="status-button" onClick={onSwap} title="Swap interviewer and interviewee">
        <Icon name="swap" size={14} />Swap roles
      </button>
      <div className="grow" />
      <span className="status-round" title={`Round: ${round.label}`}>
        <strong>{round.label}</strong>
        {/* The length and the AI rule are only stated when someone chose this round. */}
        {chosen && <span>{round.minutes} min · {round.ai ? 'AI allowed' : 'No AI'}</span>}
      </span>
      <button className="status-button" onClick={onSaveCopy} title="Keep a copy in this browser’s history">
        <Icon name="summary" size={14} />Save copy
      </button>
      <StatusSelect label="Interview type" value={interviewType} options={INTERVIEW_TYPES} onChange={onType} />
      {/* No language where the tab decides it. */}
      {language && <StatusSelect label="Language" value={language} options={LANGUAGES} onChange={onLanguage} />}
    </footer>
  )
}
