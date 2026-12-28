import ConfirmDialog from '../components/ConfirmDialog'
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import TelemetryPanel from '../components/TelemetryPanel'
import { API_BASE } from '../utils/server'

export default function Admin() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [closing, setClosing] = useState(null) // room ID waiting for confirmation
  const [closeError, setCloseError] = useState(null)
  const [terminating, setTerminating] = useState(null)
  const [passkey, setPasskey] = useState(() => sessionStorage.getItem('mockpad-admin-passkey') || '')
  const [loginError, setLoginError] = useState(null)

  const fetchStats = async () => {
    if (!passkey) {
      setLoading(false)
      return
    }
    try {
      const res = await fetch(`${API_BASE}/api/admin/status`, {
        headers: { 'x-passkey': passkey }
      })
      if (res.status === 401) {
        sessionStorage.removeItem('mockpad-admin-passkey')
        setPasskey('')
        setLoginError('Invalid administrator passkey')
        throw new Error('Unauthorized')
      }
      if (!res.ok) throw new Error('Failed to fetch status')
      const data = await res.json()
      setStats(data)
      setError(null)
      setLoginError(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // Poll stats every 3 seconds
  useEffect(() => {
    fetchStats()
    const timer = setInterval(fetchStats, 3000)
    return () => clearInterval(timer)
  }, [passkey])

  const handleEndRoom = async (roomId) => {
    setClosing(null)
    setCloseError(null)
    setTerminating(roomId)
    try {
      const res = await fetch(`${API_BASE}/end-room`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId }),
      })
      if (!res.ok) throw new Error('Failed to close room')
      fetchStats()
    } catch (err) {
      setCloseError(err.message)
    } finally {
      setTerminating(null)
    }
  }

  const formatUptime = (sec) => {
    const hrs = Math.floor(sec / 3600)
    const mins = Math.floor((sec % 3600) / 60)
    const secs = sec % 60
    return `${hrs}h ${mins}m ${secs}s`
  }

  if (!passkey) {
    return (
      <div style={styles.loginPage}>
        <div style={styles.loginCard}>
          <h2 style={styles.loginTitle}>MockPad Admin Authentication</h2>
          <p style={styles.loginSub}>Enter your administrative passkey to unlock the control node.</p>
          
          {loginError && (
            <div style={{ color: 'var(--danger-text)', fontSize: 'var(--text-md)', marginBottom: '14px', fontFamily: 'var(--font)', fontWeight: 'bold' }}>
              ⚠ {loginError}
            </div>
          )}

          <form onSubmit={(e) => {
            e.preventDefault()
            const val = e.target.passkey.value
            setLoginError(null)
            setLoading(true)
            sessionStorage.setItem('mockpad-admin-passkey', val)
            setPasskey(val)
          }} style={styles.loginForm}>
            <input
              type="password"
              name="passkey"
              placeholder="Enter admin passkey..."
              style={styles.loginInput}
              autoFocus
              required
            />
            <button type="submit" style={styles.loginBtn}>Unlock Node</button>
          </form>
        </div>
      </div>
    )
  }

  if (loading && !stats) {
    return (
      <div style={styles.loadingPage}>
        <div style={styles.spinner} />
        <div style={styles.loadingText}>Fetching Agentic Controls Dashboard...</div>
      </div>
    )
  }

  const system = stats?.system ?? { heapUsedMb: 0, rssMb: 0, uptimeSec: 0, totalConnections: 0 }
  const rooms = stats?.rooms ?? []

  // Heap usage percentage relative to 120MB threshold
  const heapPct = Math.min(100, Math.round((system.heapUsedMb / 120) * 100))

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div style={styles.headerTitleRow}>
          <h1 style={styles.h1}>MockPad Control Center</h1>
          <div style={styles.liveBadge}>
            <span style={styles.pulseDot} /> LIVE
          </div>
        </div>
        <p style={styles.subtitle}>Agentic administrative control and server monitoring node.</p>
      </header>

      {error && (
        <div style={styles.errorBanner}>
          ⚠ Connection Offline: {error}. Retrying connection...
        </div>
      )}

      {closeError && <div role="alert" style={styles.errorBanner}>⚠ {closeError}. Try again.</div>}

      {closing && (
        <ConfirmDialog
          title="Close this room?"
          message={`Everyone in ${closing} is disconnected and its contents are deleted.`}
          confirmLabel="Close room"
          onConfirm={() => handleEndRoom(closing)}
          onCancel={() => setClosing(null)}
        />
      )}

      {/* Metric Grid */}
      <div style={styles.grid}>
        {/* Metric 1 */}
        <div style={styles.card}>
          <div style={styles.cardLabel}>Server Memory (Heap)</div>
          <div style={styles.cardVal}>{system.heapUsedMb} <span style={styles.unit}>MB</span></div>
          <div style={styles.progressContainer}>
            <div style={styles.progressBar(heapPct)} />
          </div>
          <div style={styles.cardSub}>
            Limit: 120MB | RSS: {system.rssMb}MB ({heapPct}% warn threshold)
          </div>
        </div>

        {/* Metric 2 */}
        <div style={styles.card}>
          <div style={styles.cardLabel}>Active Rooms</div>
          <div style={styles.cardVal}>{rooms.length} <span style={styles.unit}>Rooms</span></div>
          <div style={styles.progressContainer}>
            <div style={styles.progressBar(Math.min(100, (rooms.length / 40) * 100))} />
          </div>
          <div style={styles.cardSub}>Max Allocated Capacity: 40 Rooms</div>
        </div>

        {/* Metric 3 */}
        <div style={styles.card}>
          <div style={styles.cardLabel}>WebSocket Connections</div>
          <div style={styles.cardVal}>{system.totalConnections} <span style={styles.unit}>Users</span></div>
          <div style={styles.progressContainer}>
            <div style={styles.progressBar(Math.min(100, (system.totalConnections / 80) * 100))} />
          </div>
          <div style={styles.cardSub}>Max Socket Capacity: 80 Connections</div>
        </div>

        {/* Metric 4 */}
        <div style={styles.card}>
          <div style={styles.cardLabel}>System Uptime</div>
          <div style={styles.cardVal}>{formatUptime(system.uptimeSec)}</div>
          <div style={styles.uptimeBar} />
          <div style={styles.cardSub}>MockPad WebSocket Daemon</div>
        </div>
      </div>

      <TelemetryPanel passkey={passkey} />

      {/* Rooms Table Section */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <h2 style={styles.h2}>Active Collaborations ({rooms.length})</h2>
          <button onClick={fetchStats} style={styles.refreshBtn}>↻ Refresh Now</button>
        </div>

        {rooms.length === 0 ? (
          <div style={styles.emptyState}>
            No rooms are currently allocated in the memory pool.
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.trHead}>
                  <th style={styles.th}>Room UUID / Name</th>
                  <th style={styles.th}>Active Peers</th>
                  <th style={styles.th}>Session Age</th>
                  <th style={styles.th}>Idle Status</th>
                  <th style={styles.thAction}>Control Operations</th>
                </tr>
              </thead>
              <tbody>
                {rooms.map((room) => (
                  <tr key={room.roomId} style={styles.trBody}>
                    <td style={styles.td}>
                      <Link to={`/room/${room.roomId}`} target="_blank" style={styles.roomLink}>
                        {room.roomId} ↗
                      </Link>
                    </td>
                    <td style={styles.td}>
                      <span style={styles.connCount(room.connections)}>
                        {room.connections} {room.connections === 1 ? 'user' : 'users'}
                      </span>
                    </td>
                    <td style={styles.td}>{room.ageMinutes} minutes</td>
                    <td style={styles.td}>
                      {room.isInactive ? (
                        <span style={styles.inactiveTag}>Inactivity Timer Active</span>
                      ) : (
                        <span style={styles.activeTag}>Actively Engaged</span>
                      )}
                    </td>
                    <td style={styles.tdAction}>
                      <button
                        onClick={() => setClosing(room.roomId)}
                        disabled={terminating === room.roomId}
                        style={styles.terminateBtn}
                      >
                        {terminating === room.roomId ? 'Closing...' : 'Force Terminate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

const styles = {
  page: {
    padding: '40px',
    maxWidth: '1200px',
    margin: '0 auto',
    height: '100vh',
    overflowY: 'auto', // the body never scrolls, so long pages scroll here
    background: 'var(--surface)',
    color: 'var(--text)',
    fontFamily: 'var(--font)',
  },
  loadingPage: {
    height: '100vh',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    background: 'var(--surface)',
    color: 'var(--text-muted)',
  },
  spinner: {
    width: '40px',
    height: '40px',
    border: '3px solid var(--surface-hover)',
    borderTop: '3px solid var(--select)',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
    marginBottom: '16px',
  },
  loadingText: {
    fontSize: 'var(--text-lg)',
    fontFamily: 'var(--font)',
  },
  header: {
    marginBottom: '32px',
  },
  headerTitleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
  },
  h1: {
    margin: 0,
    fontSize: 'var(--text-xl)',
    fontWeight: '600',
    color: 'var(--text-strong)',
  },
  liveBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    background: 'var(--ok-bg)',
    color: 'var(--ok-text)',
    fontSize: 'var(--text-xs)',
    fontWeight: 'bold',
    padding: '3px 8px',
    borderRadius: 'var(--radius)',
    border: '1px solid var(--ok-border)',
  },
  pulseDot: {
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    background: 'var(--ok-text)',
    animation: 'pulse 1.5s infinite',
  },
  subtitle: {
    margin: '6px 0 0 0',
    color: 'var(--text-muted)',
    fontSize: 'var(--text-lg)',
  },
  errorBanner: {
    padding: '12px 20px',
    background: 'var(--danger-bg)',
    color: 'var(--danger-text)',
    border: '1px solid var(--danger-border)',
    borderRadius: 'var(--radius)',
    marginBottom: '24px',
    fontSize: 'var(--text-md)',
    fontFamily: 'var(--font)',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
    gap: '20px',
    marginBottom: '40px',
  },
  card: {
    background: 'var(--surface-raised)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius)',
    padding: '24px',
    display: 'flex',
    flexDirection: 'column',
    position: 'relative',
    overflow: 'hidden',
  },
  cardLabel: {
    fontSize: 'var(--text-md)',
    fontWeight: '600',
    color: 'var(--text-muted)',
    marginBottom: '8px',
  },
  cardVal: {
    fontSize: 'var(--text-xl)',
    fontWeight: '600',
    color: 'var(--text-strong)',
    marginBottom: '14px',
  },
  unit: {
    fontSize: 'var(--text-lg)',
    fontWeight: '500',
    color: 'var(--text-muted)',
  },
  progressContainer: {
    height: '4px',
    background: 'var(--border-subtle)',
    borderRadius: 'var(--radius-small)',
    overflow: 'hidden',
    marginBottom: '10px',
  },
  progressBar: (pct) => ({
    height: '100%',
    width: `${pct}%`,
    background: pct > 80 ? 'var(--danger-text)' : pct > 50 ? 'var(--warn-text)' : 'var(--select)',
    borderRadius: 'var(--radius-small)',
    transition: 'width 0.5s ease-in-out',
  }),
  uptimeBar: {
    height: '4px',
    background: 'linear-gradient(to right, var(--select), var(--ok-text))',
    borderRadius: 'var(--radius-small)',
    marginBottom: '10px',
  },
  cardSub: {
    fontSize: 'var(--text-md)',
    color: 'var(--text-muted)',
  },
  section: {
    background: 'var(--surface-raised)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius)',
    padding: '28px',
  },
  sectionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
  },
  h2: {
    margin: 0,
    fontSize: 'var(--text-xl)',
    fontWeight: '600',
    color: 'var(--text-strong)',
  },
  refreshBtn: {
    background: 'var(--border-subtle)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
    color: 'var(--text)',
    padding: '6px 12px',
    fontSize: 'var(--text-md)',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'background 0.2s',
  },
  emptyState: {
    padding: '40px 0',
    textAlign: 'center',
    color: 'var(--text-muted)',
    fontSize: 'var(--text-lg)',
    fontStyle: 'italic',
  },
  tableWrapper: {
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
  },
  trHead: {
    borderBottom: '1px solid var(--border-subtle)',
  },
  th: {
    padding: '12px 16px',
    fontSize: 'var(--text-md)',
    color: 'var(--text-muted)',
    fontWeight: '600',
  },
  thAction: {
    padding: '12px 16px',
    fontSize: 'var(--text-md)',
    color: 'var(--text-muted)',
    fontWeight: '600',
    textAlign: 'right',
  },
  trBody: {
    borderBottom: '1px solid var(--border-subtle)',
    ':hover': {
      background: 'var(--surface-hover)',
    },
  },
  td: {
    padding: '16px',
    fontSize: 'var(--text-lg)',
    color: 'var(--text)',
  },
  tdAction: {
    padding: '16px',
    textAlign: 'right',
  },
  roomLink: {
    color: 'var(--select)',
    textDecoration: 'none',
    fontWeight: '600',
    fontFamily: 'var(--font-code)',
  },
  connCount: (count) => ({
    background: count > 0 ? 'var(--accent-bg)' : 'var(--surface-hover)',
    color: count > 0 ? 'var(--select)' : 'var(--text-muted)',
    padding: '3px 8px',
    borderRadius: 'var(--radius)',
    fontSize: 'var(--text-md)',
    fontWeight: '600',
  }),
  inactiveTag: {
    background: 'var(--warn-bg)',
    color: 'var(--warn-text)',
    padding: '3px 8px',
    borderRadius: 'var(--radius)',
    fontSize: 'var(--text-xs)',
    fontWeight: 'bold',
  },
  activeTag: {
    background: 'var(--ok-bg)',
    color: 'var(--ok-text)',
    padding: '3px 8px',
    borderRadius: 'var(--radius)',
    fontSize: 'var(--text-xs)',
    fontWeight: 'bold',
  },
  terminateBtn: {
    background: 'var(--danger-bg)',
    border: '1px solid var(--danger-border)',
    borderRadius: 'var(--radius)',
    color: 'var(--danger-text)',
    padding: '6px 12px',
    fontSize: 'var(--text-md)',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s',
    ':hover': {
      background: 'var(--danger-text)',
      color: 'var(--text-strong)',
    },
  },
  loginPage: {
    height: '100vh',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    background: 'var(--surface)',
    color: 'var(--text-muted)',
    padding: '20px',
  },
  loginCard: {
    background: 'var(--surface-raised)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius)',
    padding: '40px',
    maxWidth: '400px',
    width: '100%',
    textAlign: 'center',
    boxShadow: '0 8px 30px rgb(0 0 0 / 0.5)',
  },
  loginTitle: {
    margin: '0 0 10px 0',
    fontSize: 'var(--text-xl)',
    fontWeight: '600',
    color: 'var(--text-strong)',
  },
  loginSub: {
    margin: '0 0 24px 0',
    fontSize: 'var(--text-md)',
    color: 'var(--text-muted)',
    lineHeight: '1.5',
  },
  loginForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  loginInput: {
    background: 'var(--surface)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius)',
    color: 'var(--text-strong)',
    padding: '12px',
    fontSize: 'var(--text-lg)',
    textAlign: 'center',
    transition: 'border-color 0.2s',
  },
  loginBtn: {
    background: 'var(--run)',
    border: 'none',
    borderRadius: 'var(--radius)',
    color: 'var(--run-text)',
    padding: '12px',
    fontSize: 'var(--text-lg)',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'background 0.2s',
  },
}
