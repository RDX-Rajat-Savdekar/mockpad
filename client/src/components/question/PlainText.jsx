// Question text is untrusted and full of things like List<String>, so it is only
// ever rendered as text. `code` spans are the one bit of formatting kept.
export default function PlainText({ text }) {
  return text.split(/`([^`\n]+)`/).map((part, i) => (
    i % 2 ? <code key={i} style={codeStyle}>{part}</code> : part
  ))
}

const codeStyle = { color: 'var(--code-text)', fontFamily: 'var(--font-code)' }
