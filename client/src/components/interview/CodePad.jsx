import { useEffect, useRef } from 'react'
import Editor from '../Editor'

// MockPad's own editor, with the lines the AI commented on marked.
export default function CodePad({ language = 'python', start, onChange, quotes }) {
  const editorRef = useRef(null)
  const marksRef = useRef(null)
  const wanted = quotes.join('\n')

  function mark() {
    const model = editorRef.current?.getModel()
    if (!model) return
    marksRef.current.set(quotes.flatMap((quote) => {
      const [found] = model.findMatches(quote, false, false, true, null, false, 1)
      return found ? [{ range: found.range, options: { inlineClassName: 'iv-code-mark' } }] : []
    }))
  }
  useEffect(mark, [wanted]) // eslint-disable-line react-hooks/exhaustive-deps -- `wanted` stands for the quotes

  return (
    <div className="iv-editor">
      <Editor
        language={language}
        onChange={(text) => onChange(text ?? '')}
        onMount={(editor) => {
          editorRef.current = editor
          marksRef.current = editor.createDecorationsCollection()
          editor.setValue(start)
          editor.setPosition(editor.getModel().getPositionAt(start.length))
          editor.focus()
          mark()
        }}
        loading={<p className="iv-quiet">Loading the editor…</p>}
      />
    </div>
  )
}
