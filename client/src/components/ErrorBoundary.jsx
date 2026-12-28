import { Component } from 'react'
import { trackError } from '../utils/telemetry'

export default class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    trackError(error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    if (this.props.fallback) return this.props.fallback
    return (
      <div style={styles.page}>
        <h1 style={styles.title}>Something broke on this page</h1>
        <p style={styles.text}>Your room is saved on the server. Reload to rejoin it.</p>
        <button style={styles.button} onClick={() => window.location.reload()}>Reload</button>
      </div>
    )
  }
}

const styles = {
  page: {
    height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center',
    justifyContent: 'center', gap: '12px', background: 'var(--surface)',
    fontFamily: 'var(--font)',
  },
  title: { color: 'var(--text-strong)', fontSize: 'var(--text-xl)' },
  text: { color: 'var(--text-muted)', fontSize: 'var(--text-lg)' },
  button: {
    background: 'var(--run)', color: 'var(--run-text)', border: 'none', borderRadius: 'var(--radius)',
    padding: '10px 18px', fontSize: 'var(--text-lg)', fontWeight: '600', cursor: 'pointer',
  },
}
