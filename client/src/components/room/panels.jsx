import { LANGUAGES } from '../../data/roomOptions'
import Editor from '../Editor'
import { NotesPanel } from '../Notes'
import ResourcesPanel from '../ResourcesPanel'
import InterviewerGuide from '../question/InterviewerGuide'
import QuestionPane, { ChangeQuestion } from '../question/QuestionPane'
import Probes from '../rounds/Probes'
import Requirements from '../rounds/Requirements'
import Scorecard from '../rounds/Scorecard'
import SharedScorecards from '../rounds/SharedScorecards'
import StoryBank from '../rounds/StoryBank'
import LazyAiRound from './LazyAiRound'
import LazyWhiteboard from './LazyWhiteboard'

const hasStories = ({ round }) => round.tools.includes('stories')

// A board or file with something in it is worth a tab, whoever made it and whatever the round.
const usesCode = ({ round, aiRound, used }) => !aiRound && (round.tools.includes('code') || used.code)
const usesBoard = ({ round, aiRound, used }) => used.board || (!aiRound && !hasStories({ round }))

/*
 * Every panel in the room. One entry here adds its button in the left bar (side panels) or
 * its tab, its place on phones and its command in the palette.
 *
 *   id       unique across all three lists; it is saved in the browser, so keep it stable
 *   label    name shown everywhere
 *   render   (room) => content; `room` is the object built in pages/Room.jsx
 *   roles    optional; leave out for everyone. Others never get the panel rendered
 *   when     optional; (state) => whether the room has this panel now. `state` is in Room.jsx
 *   usual    optional; (state) => whether it is on screen without being asked for. When it
 *            is not, it waits under Open in the room menu
 *   quiet    optional; opens only when chosen, for panels that turn up mid-interview
 *   keywords optional; more words that find its command
 *   icon     side panels only; a name from Icon.jsx
 *   short    side panels only, optional; the name under its icon when `label` does not fit
 *   aiLabel  side panels only, optional; its name in an AI round
 *   project  side panels only; in an AI round the project draws it (see AiCodingRound.jsx)
 *   isPrivate side panels only; says so in its header
 *   actions  side panels only, optional; (room) => buttons for its header
 *   tabLabel optional; (room) => text for the tab when it differs from `label`
 *   opensFor optional, center tabs only; the `firstTab` of rounds that open on it, when
 *            that is not its own id (see data/rounds/list.js)
 *   ownsRun  optional, center tabs only; it runs its own code, so the bottom panel is
 *            hidden while it is open
 *   lazy     optional, center tabs only; not rendered until first opened
 *
 * Panels stay mounted once rendered, so switching tabs never loses their state.
 */
export const SIDE_PANELS = [
  {
    id: 'question',
    label: 'Question',
    aiLabel: 'Task',
    icon: 'question',
    project: true,
    keywords: 'problem prompt task',
    actions: (room) => <ChangeQuestion room={room} />,
    render: (room) => <QuestionPane room={room} />,
  },
  {
    id: 'assistant',
    label: 'Assistant',
    icon: 'assistant',
    project: true,
    when: ({ aiSide }) => aiSide,
    keywords: 'ai ask chat',
  },
  {
    id: 'guide',
    label: 'Guide',
    icon: 'guide',
    project: true, // which brings its own notes for the interviewer
    isPrivate: true,
    roles: ['interviewer'],
    keywords: 'interviewer hints follow-ups notes solution timeline',
    render: (room) => <InterviewerGuide sharedMap={room.sharedMap} interviewType={room.interviewType} />,
  },
  {
    id: 'scorecard',
    label: 'Scorecard',
    icon: 'scorecard',
    roles: ['interviewer'],
    keywords: 'score rubric feedback share',
    render: (room) => (
      <Scorecard
        key={room.round.id}
        sharedMap={room.sharedMap}
        round={room.round}
        roomId={room.roomId}
        userId={room.userId}
        userName={room.userName}
      />
    ),
  },
  {
    id: 'requirements',
    label: 'Requirements',
    short: 'Reqs',
    icon: 'requirements',
    when: ({ round }) => round.tools.includes('requirements'),
    keywords: 'estimates scale',
    render: (room) => <Requirements doc={room.doc} readOnly={room.role === 'viewer'} />,
  },
  {
    id: 'feedback',
    label: 'Feedback',
    icon: 'feedback',
    when: ({ feedback }) => feedback.length > 0,
    quiet: true,
    keywords: 'shared scorecard',
    render: (room) => <SharedScorecards cards={room.feedback} />,
  },
  {
    id: 'notes',
    label: 'Notes',
    icon: 'notes',
    render: (room) => <NotesPanel roomId={room.roomId} sharedMap={room.sharedMap} myRole={room.role} />,
  },
  {
    id: 'resources',
    label: 'Resources',
    icon: 'resources',
    usual: ({ aiRound, role }) => !aiRound && role !== 'viewer',
    keywords: 'patterns templates tips',
    render: (room) => <ResourcesPanel interviewType={room.interviewType} onInsertCode={room.insertCode} />,
  },
]

export const CENTER_TABS = [
  {
    id: 'code',
    label: 'Code',
    tabLabel: (room) => LANGUAGES[room.language]?.file ?? 'solution.txt',
    usual: usesCode,
    keywords: 'editor',
    render: (room) => <Editor language={room.language} onMount={room.onEditorMount} readOnly={room.role === 'viewer'} />,
  },
  {
    id: 'whiteboard',
    label: 'Whiteboard',
    usual: usesBoard,
    keywords: 'board draw',
    lazy: true,
    render: (room) => (
      <LazyWhiteboard
        doc={room.doc}
        awareness={room.awareness}
        onApi={room.onWhiteboardApi}
        shapesApi={room.round.tools.includes('shapes') && room.role !== 'viewer' ? room.whiteboardApi : null}
      />
    ),
  },
  {
    id: 'probes',
    label: 'Probes',
    roles: ['interviewer'],
    when: hasStories,
    opensFor: 'stories',
    keywords: 'behavioral follow-ups',
    render: ({ question }) => <div className="rd-center"><Probes key={question?.id} question={question} /></div>,
  },
  {
    id: 'stories',
    label: 'My stories',
    roles: ['interviewee'],
    when: hasStories,
    keywords: 'behavioral story bank',
    render: () => <div className="rd-center"><StoryBank inRoom /></div>,
  },
  {
    id: 'ai',
    label: 'AI project',
    when: ({ aiRound, aiStart, aiWanted }) => aiRound || aiStart !== null || aiWanted,
    ownsRun: true,
    lazy: true,
    keywords: 'files tests assistant task',
    render: (room) => (
      <LazyAiRound
        doc={room.doc}
        awareness={room.awareness}
        roomId={room.roomId}
        myRole={room.role}
        me={room.me}
        kind={room.round.id.match(/^ai-(closed|open)$/)?.[1]}
        sideContainer={room.aiContainer}
        sidePanel={room.sideTab}
        onView={room.onAiView}
      />
    ),
  },
]

export const BOTTOM_PANELS = [
  {
    id: 'output',
    label: 'Output',
    keywords: 'result console',
    render: (room) => (
      <pre className="output-text" tabIndex={0} aria-label="Run output">
        {room.output || `Run your code to see its output here (${room.shortcut('run')}).`}
      </pre>
    ),
  },
]
