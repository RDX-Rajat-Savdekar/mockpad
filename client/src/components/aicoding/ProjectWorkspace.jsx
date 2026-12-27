import { useEffect, useState } from 'react'
import ConfirmDialog from '../ConfirmDialog'
import { loadStarter } from '../../data/aicoding/loadProject'
import { addToLog, createFile, event, filesOf } from './round'
import ProjectEditor from './ProjectEditor'
import TestsPanel from './TestsPanel'

function useStarter(projectId) {
  const [starter, setStarter] = useState({})
  useEffect(() => {
    let current = true
    // Only used to tell which files came with the project, so it can fail quietly.
    loadStarter(projectId).then((files) => current && setStarter(files), () => {})
    return () => { current = false }
  }, [projectId])
  return starter
}

export default function ProjectWorkspace({ doc, awareness, me, round, files, tests, runner, testRunner, canEdit, isPresent, onOpenFile }) {
  const { project, startedAt } = round
  const starter = useStarter(project.id)
  const [tabs, setTabs] = useState([project.open])
  const [active, setActive] = useState(project.open)
  const [adding, setAdding] = useState(null) // { path, problem }
  const [deleting, setDeleting] = useState(null) // path

  const openTabs = tabs.filter((path) => path in files)
  const path = active in files ? active : openTabs[0]
  useEffect(() => onOpenFile(path), [onOpenFile, path])

  function open(next) {
    setTabs((all) => (all.includes(next) ? all : [...all, next]))
    setActive(next)
  }

  function close(closing) {
    const left = openTabs.filter((p) => p !== closing)
    setTabs(left)
    if (closing === path) setActive(left.at(-1))
  }

  function add(e) {
    e.preventDefault()
    const name = adding.path.trim()
    const problem = createFile(doc, name)
    if (problem) return setAdding({ path: name, problem })
    setAdding(null)
    open(name)
  }

  function remove() {
    filesOf(doc).delete(deleting)
    setDeleting(null)
  }

  function onPaste(lines) {
    doc.getMap('shared').set('pasteEvent', { name: me.name, lines, uid: me.id, t: Date.now() })
    addToLog(doc, event('paste', me, { lines }))
  }

  return (
    <div className="ai-workspace">
      <nav className="ai-files" aria-label="Project files">
        <div className="ai-files-head">
          <span>Files</span>
          {canEdit && <button className="ai-icon-button" aria-label="New file" title="New file" onClick={() => setAdding({ path: '' })}>+</button>}
        </div>
        {adding && (
          <form onSubmit={add} className="ai-new-file">
            <input
              autoFocus
              aria-label="File name"
              aria-invalid={Boolean(adding.problem)}
              placeholder="notes.md"
              value={adding.path}
              onChange={(e) => setAdding({ path: e.target.value })}
              onKeyDown={(e) => e.key === 'Escape' && setAdding(null)}
            />
            {adding.problem && <p role="alert" className="ai-error">{adding.problem}</p>}
          </form>
        )}
        <ul>
          {Object.keys(files).map((name) => (
            <li key={name}>
              <button className="ai-file" aria-current={name === path} title={name} onClick={() => open(name)}>
                {name.split('/').pop()} <span className="ai-muted">{name.split('/').slice(0, -1).join('/')}</span>
              </button>
              {canEdit && !(name in starter) && Object.keys(starter).length > 0 && (
                <button className="ai-icon-button" aria-label={`Delete ${name}`} title="Delete" onClick={() => setDeleting(name)}>×</button>
              )}
            </li>
          ))}
        </ul>
      </nav>

      <div className="ai-main">
        <div className="ai-tabs ai-editor-tabs">
          {openTabs.map((name) => (
            <span key={name} className="ai-editor-tab" data-active={name === path}>
              <button className="ai-tab" aria-pressed={name === path} title={name} onClick={() => setActive(name)}>{name.split('/').pop()}</button>
              <button className="ai-icon-button" aria-label={`Close ${name}`} onClick={() => close(name)}>×</button>
            </span>
          ))}
          {!canEdit && <span className="ai-tabs-note">Viewers can read only</span>}
        </div>
        <div className="ai-editor">
          {path ? (
            <ProjectEditor
              key={startedAt}
              path={path}
              yText={filesOf(doc).get(path)}
              awareness={awareness}
              readOnly={!canEdit}
              onPaste={onPaste}
              onRun={canEdit && !runner.status ? runner.run : null}
            />
          ) : <p className="ai-empty">Choose a file to open it.</p>}
        </div>
        <TestsPanel {...{ files, starter, tests, runner, testRunner, canEdit, isPresent }} />
      </div>

      {deleting && (
        <ConfirmDialog
          title={`Delete ${deleting}?`}
          message="This removes the file for everyone in the room."
          confirmLabel="Delete file"
          onConfirm={remove}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  )
}
