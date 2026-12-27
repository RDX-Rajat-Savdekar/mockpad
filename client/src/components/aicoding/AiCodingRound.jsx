import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useIsPresent, useYjsJson } from '../../hooks/useYjsJson'
import { describeTask, useAssistant } from '../../hooks/useAssistant'
import { useProjectTests } from '../../hooks/useProjectTests'
import { filesOf, logOf, readFiles, readLog, readRound, readTests, roundOf } from './round'
import AssistantPanel from './AssistantPanel'
import InterviewerPanel from './InterviewerPanel'
import ProjectPicker from './ProjectPicker'
import ProjectWorkspace from './ProjectWorkspace'
import TaskPanel from './TaskPanel'
import './aicoding.css'

// An AI coding round. It fills its parent with the project (files, editor, tests) and
// draws the task, assistant and interviewer panels in `sideContainer`, an element
// anywhere on the page. Without one they sit to the right of the project.
// `kind` ('closed' or 'open') only decides which projects are listed first.
// `onView` is told { task, path, yText }: the task as everyone sees it and the file that
// is open here, or null once there is none.
export default function AiCodingRound({ doc, awareness, roomId, myRole, me, kind, sideContainer, onView }) {
  const roundJson = useYjsJson(roundOf(doc))
  const round = readRound(roundJson)
  const isInterviewer = myRole === 'interviewer'
  const [picking, setPicking] = useState(false)

  if (!round || (picking && isInterviewer)) {
    return (
      <ProjectPicker
        doc={doc}
        me={me}
        kind={kind}
        canStart={isInterviewer}
        replacing={Boolean(round)}
        onClose={() => setPicking(false)}
      />
    )
  }
  return (
    <Round
      key={round.startedAt}
      {...{ doc, awareness, roomId, me, round, roundJson, isInterviewer, sideContainer, onView }}
      canEdit={myRole !== 'viewer'}
      onChangeProject={() => setPicking(true)}
    />
  )
}

const TABS = ['Task', 'Assistant', 'Interviewer']

function Round({ doc, awareness, roomId, me, round, roundJson, isInterviewer, canEdit, sideContainer, onChangeProject, onView }) {
  const files = useYjsJson(filesOf(doc), readFiles)
  const log = readLog(useYjsJson(logOf(doc)))
  const isPresent = useIsPresent(awareness)
  const runner = useProjectTests(doc, me, canEdit)
  const assistant = useAssistant({ doc, roomId, me, unlockedAt: roundJson.unlockedAt })
  const tests = readTests(roundJson.tests)
  const [chosenTab, setTab] = useState('Task')
  const tab = chosenTab === 'Interviewer' && !isInterviewer ? 'Task' : chosenTab

  const [path, setPath] = useState(null)
  const yText = path in files ? filesOf(doc).get(path) : null
  const task = describeTask(round)
  useEffect(() => {
    onView?.({ task, path, yText })
    return () => onView?.(null)
  }, [onView, task, path, yText])

  const side = (
    <section className="ai-side" aria-label="AI coding round">
      <div className="ai-tabs">
        {TABS.filter((name) => name !== 'Interviewer' || isInterviewer).map((name) => (
          <button key={name} className="ai-tab" aria-pressed={tab === name} onClick={() => setTab(name)}>{name}</button>
        ))}
        {tab === 'Interviewer' && <span className="ai-tabs-note">Only you see this</span>}
      </div>
      {tab === 'Task' && <TaskPanel {...{ doc, me, round, tests, canEdit }} />}
      {/* Stays mounted so a half-written question is kept. */}
      <div className="ai-fill" hidden={tab !== 'Assistant'}>
        <AssistantPanel {...{ doc, me, round, files, log, assistant, canEdit, isInterviewer, isPresent }} />
      </div>
      {tab === 'Interviewer' && <InterviewerPanel {...{ doc, me, round, log, onChangeProject }} />}
    </section>
  )

  return (
    <div className={sideContainer === undefined ? 'ai-round ai-round-with-side' : 'ai-round'}>
      <ProjectWorkspace
        {...{ doc, awareness, me, round, files, tests, runner, canEdit, isPresent }}
        testRunner={roundJson.testRunner}
        onOpenFile={setPath}
      />
      {sideContainer === undefined ? side : sideContainer && createPortal(side, sideContainer)}
    </div>
  )
}
