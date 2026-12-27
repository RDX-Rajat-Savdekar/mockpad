import { LANGUAGES } from '../../data/roomOptions'
import Editor from '../Editor'
import { NotesPanel } from '../Notes'
import ResourcesPanel from '../ResourcesPanel'
import InterviewerGuide from '../question/InterviewerGuide'
import Probes from '../rounds/Probes'
import Requirements from '../rounds/Requirements'
import Scorecard from '../rounds/Scorecard'
import SharedScorecards from '../rounds/SharedScorecards'
import StoryBank from '../rounds/StoryBank'
import LazyAiRound from './LazyAiRound'
import LazyWhiteboard from './LazyWhiteboard'

const hasStories = ({ round }) => round.tools.includes('stories')

/*
 * Every panel in the room. One entry here adds the tab, its button in the left bar
 * (side panels), its tab on phones and its command in the palette.
 *
 *   id       unique across all three lists; it is saved in the browser, so keep it stable
 *   label    name shown everywhere
 *   render   (room) => content; `room` is the object built in pages/Room.jsx
 *   roles    optional; leave out for everyone. Others never get the panel rendered
 *   when     optional; ({ round, feedback, aiRound, aiStart, aiWanted, aiSide }) => whether the room has this panel now
 *   quiet    optional; opens only when chosen, for panels that turn up mid-interview
 *   keywords optional; more words that find its command
 *   icon     side panels only; a name from Icon.jsx
 *   tabLabel optional; (room) => text for the tab when it differs from `label`
 *   opensFor optional, center tabs only; the `firstTab` of rounds that open on it, when
 *            that is not its own id (see data/rounds/list.js)
 *   ownsRun  optional, center tabs only; it runs its own code, so Run, Stop and the bottom
 *            panel are hidden while it is open
 *   lazy     optional, center tabs only; not rendered until first opened
 *
 * Panels stay mounted once rendered, so switching tabs never loses their state.
 */
export const SIDE_PANELS = [
  {
    id: 'guide',
    label: 'Guide',
    icon: 'guide',
    roles: ['interviewer'],
    // An AI project brings its own notes for the interviewer.
    when: ({ aiSide }) => !aiSide,
    keywords: 'interviewer hints follow-ups',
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
    render: (room) => <NotesPanel sharedMap={room.sharedMap} myRole={room.role} />,
  },
  {
    id: 'resources',
    label: 'Resources',
    icon: 'resources',
    keywords: 'patterns templates tips',
    render: (room) => <ResourcesPanel interviewType={room.interviewType} onInsertCode={room.insertCode} />,
  },
]

export const CENTER_TABS = [
  {
    id: 'code',
    label: 'Code',
    tabLabel: (room) => LANGUAGES[room.language]?.file ?? 'solution.txt',
    keywords: 'editor',
    render: (room) => <Editor language={room.language} onMount={room.onEditorMount} readOnly={room.role === 'viewer'} />,
  },
  {
    id: 'whiteboard',
    label: 'Whiteboard',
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
        {room.output || 'Hit Run to see output here'}
      </pre>
    ),
  },
]
