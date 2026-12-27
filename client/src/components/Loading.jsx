export default function Loading({ text, style }) {
  return <div role="status" style={{ ...styles.loading, ...style }}>{text}</div>
}

const styles = {
  loading: {
    width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: '#1e1e1e', color: '#999', fontSize: '13px', fontFamily: 'var(--font)',
  },
}
