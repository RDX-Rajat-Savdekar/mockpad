import '../styles/dialog.css'

const FEATURES = [
  ['Live code editor', 'The editor from VS Code, shared by everyone. Pick the language next to Run.'],
  ['Code runner', 'Run Python, JavaScript, Java or C++ without leaving the room. Everyone sees the output.'],
  ['Side panel', 'One panel at a time, chosen from the icons on the left. Press a lit icon to hide it.'],
  ['Whiteboard', 'A shared canvas for diagrams and sketches. It is added to your summary.'],
  ['Timer', 'Shared by everyone. Press the time to choose a length, count up or reset it.'],
  ['People and roles', 'The first person is the interviewer, the second the interviewee, and others are viewers who can read the code. Press the names at the top to change your role or swap.'],
  ['Notes', 'Private until you share them. Shared notes show the name and role of whoever wrote them.'],
  ['Resources', 'Coding patterns with templates, STAR questions, a system design checklist and general tips.'],
  ['Summary', 'Download the code, shared notes, people and whiteboard from the room menu, at the top right.'],
  ['Paste notice', 'Everyone is told when someone pastes code, who it was and how many lines.'],
]

export default function FeaturesModal({ shortcut, onClose }) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Help" className="sheet" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>What MockPad does</h2>
          <button autoFocus onClick={onClose} aria-label="Close help" className="button button-icon">✕</button>
        </header>
        <dl>
          {FEATURES.map(([name, about]) => <div key={name}><dt>{name}</dt><dd>{about}</dd></div>)}
        </dl>
        <footer>
          <p>Commands {shortcut('palette')} · Run {shortcut('run')} · Side panel {shortcut('toggle-side')} · Output {shortcut('toggle-bottom')}</p>
          <button onClick={onClose} className="button button-main">Close</button>
        </footer>
      </div>
    </div>
  )
}
