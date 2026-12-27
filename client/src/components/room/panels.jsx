import { LANGUAGES } from '../../data/roomOptions'
import Editor from '../Editor'
import { NotesPanel } from '../Notes'
import ResourcesPanel from '../ResourcesPanel'
import InterviewerGuide from '../question/InterviewerGuide'
import LazyWhiteboard from './LazyWhiteboard'

/*
 * Every panel in the room. One entry here adds the tab, its button in the left bar
 * (side panels), its tab on phones and its command in the palette.
 *
 *   id       unique across all three lists; it is saved in the browser, so keep it stable
 *   label    name shown everywhere
 *   render   (room) => content; `room` is the object built in pages/Room.jsx
 *   roles    optional; leave out for everyone. Others never get the panel rendered
 *   keywords optional; more words that find its command
 *   icon     side panels only; a name from Icon.jsx
 *   hint     optional; a few words at the right of the tab row while it is open
 *   tabLabel optional; (room) => text for the tab when it differs from `label`
 *   opensFor optional, center tabs only; interview types that open on this tab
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
    hint: 'Only you see this',
    keywords: 'interviewer hints follow-ups',
    render: (room) => <InterviewerGuide sharedMap={room.sharedMap} interviewType={room.interviewType} />,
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
    opensFor: ['system-design'],
    lazy: true,
    render: (room) => <LazyWhiteboard doc={room.doc} awareness={room.awareness} onApi={room.onWhiteboardApi} />,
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
