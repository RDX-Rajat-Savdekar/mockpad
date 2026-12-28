export default function Loading({ text, style }) {
  return <div role="status" style={{ ...styles.loading, ...style }}>{text}</div>
}

const styles = {
  loading: {
    width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: 'var(--surface)', color: 'var(--text-muted)', fontSize: 'var(--text-md)', fontFamily: 'var(--font)',
  },
}
