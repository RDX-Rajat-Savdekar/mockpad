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
    justifyContent: 'center', gap: '12px', background: '#141416',
    fontFamily: 'system-ui, -apple-system, sans-serif',
  },
  title: { color: '#fff', fontSize: '22px' },
  text: { color: '#8E9AA8', fontSize: '14px' },
  button: {
    background: '#3B82F6', color: '#fff', border: 'none', borderRadius: '6px',
    padding: '10px 18px', fontSize: '14px', fontWeight: '600', cursor: 'pointer',
  },
}
