import MonacoEditor from '@monaco-editor/react'

// Monaco measures letters itself and cannot read CSS variables, so it is given their values.
const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

function setUp(monaco) {
  monaco.editor.defineTheme('mockpad', {
    base: 'vs-dark',
    inherit: true,
    rules: [],
    colors: {
      'editor.background': token('--surface'),
      'editor.lineHighlightBorder': token('--border-subtle'),
      'editor.selectionBackground': `${token('--select')}40`,
      'editorCursor.foreground': token('--select'),
      'editorLineNumber.foreground': '#8a8a8a',
      'editorLineNumber.activeForeground': token('--text-strong'),
      'editorWidget.background': token('--surface-raised'),
      focusBorder: token('--select'),
    },
  })
  // Until the font has loaded, Monaco has the widths of the one shown in its place.
  document.fonts.load("14px 'Geist Mono'").then(() => monaco.editor.remeasureFonts(), () => {})
}

export default function Editor({ language, onChange, onMount, readOnly = false, loading }) {
  return (
    <MonacoEditor
      height="100%"
      language={language}
      theme="mockpad"
      beforeMount={setUp}
      onChange={onChange}
      onMount={onMount}
      loading={loading}
      options={{
        fontFamily: token('--font-code'),
        fontSize: 14,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        wordWrap: 'on',
        readOnly,
      }}
    />
  )
}
