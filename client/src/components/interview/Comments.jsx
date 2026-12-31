// The AI's remarks on something typed. Once the quoted text is changed, a remark has been dealt with.
export default function Comments({ comments, label, onDismiss }) {
  if (!comments.length) return null
  return (
    <ul className="iv-comments" aria-label={label}>
      {comments.slice(-3).map(({ quote, text }) => (
        <li key={text}>
          <q>{quote}</q>
          <span>{text}</span>
          <button type="button" aria-label="Remove this comment" onClick={() => onDismiss(text)}>×</button>
        </li>
      ))}
    </ul>
  )
}
