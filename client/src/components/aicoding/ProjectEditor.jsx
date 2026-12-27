import { useEffect, useRef, useState } from 'react'
import { MonacoBinding } from 'y-monaco'
import Editor from '../Editor'
import Loading from '../Loading'

const languageOf = (path) => ({ py: 'python', md: 'markdown', json: 'json' })[path.split('.').pop()] ?? 'plaintext'

// One editor for the whole project. Each file gets its own Monaco model while it is open.
export default function ProjectEditor({ path, yText, awareness, readOnly, onPaste, onRun }) {
  const [mounted, setMounted] = useState(null) // { editor, monaco }
  const places = useRef(new Map()) // path → cursor and scroll position
  const actions = useRef({})
  useEffect(() => { actions.current = { onPaste, onRun } })

  useEffect(() => {
    if (!mounted || !yText) return undefined
    const { editor, monaco } = mounted
    const seen = places.current
    const model = monaco.editor.createModel('', languageOf(path))
    editor.setModel(model)
    const binding = new MonacoBinding(yText, model, new Set([editor]), awareness)
    if (seen.has(path)) editor.restoreViewState(seen.get(path))
    return () => {
      seen.set(path, editor.saveViewState())
      binding.destroy()
      model.dispose()
    }
  }, [mounted, path, yText, awareness])

  function handleMount(editor, monaco) {
    editor.onDidPaste(({ range }) => actions.current.onPaste(range.endLineNumber - range.startLineNumber + 1))
    // Not addCommand: Monaco shares those between editors, and the room's editor has this one too.
    editor.onKeyDown((e) => {
      if (e.keyCode !== monaco.KeyCode.Enter || !(e.ctrlKey || e.metaKey)) return
      e.preventDefault()
      e.stopPropagation()
      actions.current.onRun?.()
    })
    setMounted({ editor, monaco })
  }

  return <Editor onMount={handleMount} readOnly={readOnly} loading={<Loading text="Loading editor…" />} />
}
