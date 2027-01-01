import { Link } from 'react-router-dom'
import { useQuestionFile } from '../../hooks/useQuestionFile'
import { useSharedValue } from '../../hooks/useSharedValue'
import Timer from '../Timer'
import Icon from './Icon'

// `project` is the title of the AI project everyone is working on, if there is one.
// `people` and `menu` are the two menus.
export default function TitleBar({ sharedMap, project, people, menu, linkCopied, onCopyLink }) {
  const questionId = useSharedValue(sharedMap, 'questionId')
  const { data: question, failed } = useQuestionFile(questionId ? `prompt/${questionId}` : null)
  const title = project ?? (questionId ? question?.title ?? (failed ? 'Question did not load' : 'Loading question…') : '')

  return (
    <header className="title-bar">
      <Link to="/" className="brand" title="Go to the MockPad home page">MockPad</Link>
      <h1 className="room-title" title={title}>{title}</h1>
      {people}
      <Timer sharedMap={sharedMap} />
      <button className="button copy-link" data-click="copy_link" onClick={onCopyLink} title="Copy the link to this room">
        <Icon name="link" size={14} /><span aria-live="polite">{linkCopied ? 'Copied' : 'Copy link'}</span>
      </button>
      {menu}
    </header>
  )
}
