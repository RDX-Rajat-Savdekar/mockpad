import { Link } from 'react-router-dom'
import { useQuestionFile } from '../../hooks/useQuestionFile'
import { useSharedValue } from '../../hooks/useSharedValue'
import Timer from '../Timer'
import Icon from './Icon'
import PeopleButton from './PeopleButton'
import RoleName from './RoleName'

const MAX_CHIPS = 3
const ROLE_ORDER = ['interviewer', 'interviewee']

// The people in the interview come first, so viewers are the ones folded into "more".
function rank({ role }) {
  const at = ROLE_ORDER.indexOf(role)
  return at === -1 ? ROLE_ORDER.length : at
}

// `project` is the title of the AI project everyone is working on, if there is one.
export default function TitleBar({ sharedMap, project, people, isInterviewer, linkCopied, onCopyLink, onEnd, onOpenPalette, paletteShortcut }) {
  const questionId = useSharedValue(sharedMap, 'questionId')
  const { data: question, failed } = useQuestionFile(questionId ? `prompt/${questionId}` : null)
  const title = project ?? (!questionId ? 'No question yet' : question?.title ?? (failed ? 'Question did not load' : 'Loading question…'))
  const sorted = [...people].sort((a, b) => rank(a) - rank(b))
  const hidden = sorted.length - MAX_CHIPS

  return (
    <header className="title-bar" data-crowded={people.length > 2 || undefined}>
      <Link to="/" className="brand" title="Go to the MockPad home page">MockPad</Link>
      <h1 className="room-title" title={title} data-empty={(!project && !questionId) || undefined}>{title}</h1>

      <div className="peers">
        {sorted.slice(0, MAX_CHIPS).map((p, i) => (
          <span key={p.name + i} className="peer-chip" data-role={p.role} title={`${p.name}${p.isMe ? ' (you)' : ''}, ${p.role}`}>
            <span className="peer-dot" style={{ background: p.color }} />
            <span className="peer-name">{p.isMe ? 'You' : p.name}</span>
            <RoleName role={p.role} />
          </span>
        ))}
        {hidden > 0 && (
          <PeopleButton id="people-from-title" people={sorted} className="button">+{hidden} more</PeopleButton>
        )}
      </div>

      <Timer sharedMap={sharedMap} />

      <div className="title-actions">
        <button className="button" onClick={onOpenPalette} title={`Search every command (${paletteShortcut})`}>
          <Icon name="search" size={14} />Commands <kbd>{paletteShortcut}</kbd>
        </button>
        <button className="button button-accent copy-link" onClick={onCopyLink} title="Copy the link to this room">
          <Icon name="link" size={14} /><span aria-live="polite">{linkCopied ? 'Copied' : 'Copy link'}</span>
        </button>
        {isInterviewer && (
          <button className="button button-danger" onClick={onEnd} title="End this interview and delete all data">
            End interview
          </button>
        )}
      </div>
    </header>
  )
}
