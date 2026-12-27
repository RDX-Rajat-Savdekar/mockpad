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
  text: { color: '#aaa', fontSize: '12px', lineHeight: 1.6, padding: '4px 0' },
  btn: {
    background: 'none', border: '1px solid #666', borderRadius: '4px', color: '#d4d4d4',
    fontSize: '12px', fontFamily: 'var(--font)', padding: '2px 8px', cursor: 'pointer',
  },
}
