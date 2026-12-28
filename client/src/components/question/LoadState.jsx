export default function LoadState({ failed, retry, what }) {
  if (!failed) return <div role="status" style={styles.text}>Loading {what}…</div>
  return (
    <div role="alert" style={styles.text}>
      Could not load {what}. Check your connection, then try again.{' '}
      <button onClick={retry} style={styles.btn}>Try again</button>
    </div>
  )
}

const styles = {
  text: { color: 'var(--text-muted)', fontSize: 'var(--text-md)', lineHeight: 1.6, padding: '4px 0' },
  btn: {
    background: 'none', border: '1px solid var(--border-control)', borderRadius: 'var(--radius)', color: 'var(--text)',
    fontSize: 'var(--text-md)', fontFamily: 'var(--font)', padding: '2px 8px', cursor: 'pointer',
  },
}
