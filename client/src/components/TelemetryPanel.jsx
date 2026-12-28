import { useEffect, useState } from 'react'
import { API_BASE } from '../utils/server'

const POLL_MS = 30_000

const TIMINGS = [
  ['first_paint', 'Page first paint'],
  ['room_sync', 'Join a room'],
  ['room_load', 'Load saved room (server)'],
  ['run_python', 'Run Python'],
  ['run_javascript', 'Run JavaScript'],
  ['run_java', 'Run Java'],
  ['run_cpp', 'Run C++'],
]

const formatMs = (ms) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`)
const shortDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
  month: 'short', day: 'numeric', timeZone: 'UTC',
})

function DailyBars({ title, days, value, unit }) {
  const values = days.map(value)
  const max = Math.max(...values, 1)
  const total = values.reduce((a, b) => a + b, 0)
  return (
    <figure style={styles.card}>
      <figcaption style={styles.cardTitle}>{title}</figcaption>
      <div style={styles.total}>{total} <span style={styles.muted}>in {days.length} days</span></div>
      <div style={styles.bars}>
        {days.map((d, i) => (
          <div
            key={d.date}
            className="telemetry-day"
            tabIndex={0}
            aria-label={`${shortDate(d.date)}: ${values[i]} ${unit}`}
            data-tip={`${shortDate(d.date)}: ${values[i]} ${unit}`}
            style={styles.barSlot}
          >
            <div style={{ ...styles.bar, height: values[i] ? `max(3px, ${(values[i] / max) * 100}%)` : 0 }} />
          </div>
        ))}
      </div>
      <div style={styles.axis}><span>{shortDate(days[0].date)}</span><span>Today (UTC)</span></div>
    </figure>
  )
}

export default function TelemetryPanel({ passkey }) {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const res = await fetch(`${API_BASE}/api/admin/telemetry`, { headers: { 'x-passkey': passkey } })
        if (!res.ok) throw new Error(`status ${res.status}`)
        const next = await res.json()
        if (active) { setData(next); setFailed(false) }
      } catch {
        if (active) setFailed(true)
      }
    }
    load()
    const timer = setInterval(load, POLL_MS)
    return () => { active = false; clearInterval(timer) }
  }, [passkey])

  if (!data) {
    return <p style={styles.note}>{failed ? 'Telemetry is unavailable. The server may need updating.' : 'Loading telemetry…'}</p>
  }

  const { days, errors } = data
  const sum = (name) => days.reduce((n, d) => n + (d.counts[name] ?? 0), 0)
  const runs = sum('run_ok') + sum('run_unavailable')
  const latest = (name) => days.findLast((d) => d.timings[name])

  return (
    <section style={styles.wrap}>
      <h2 style={styles.h2}>Usage and speed</h2>
      {failed && <p style={styles.note}>Could not refresh. Showing the last numbers received.</p>}

      <div style={styles.grid}>
        <DailyBars title="Rooms opened" unit="rooms" days={days} value={(d) => d.counts.room_opened ?? 0} />
        <DailyBars title="Page loads" unit="loads" days={days} value={(d) => d.counts.app_load ?? 0} />
        <DailyBars title="Failed code runs" unit="failed" days={days} value={(d) => d.counts.run_unavailable ?? 0} />
      </div>
      <p style={styles.note}>
        {runs === 0
          ? 'No code runs recorded yet.'
          : `The code runner answered ${sum('run_ok')} of ${runs} runs (${Math.round((sum('run_ok') / runs) * 100)}%).`}
      </p>

      <h3 style={styles.h3}>Speed, most recent day with data</h3>
      <div style={styles.scroll}>
        <table style={styles.table}>
          <thead>
            <tr>{['', 'Typical', 'Slowest 5%', 'Samples', 'Day'].map((h) => <th key={h} style={styles.th}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {TIMINGS.map(([name, label]) => {
              const d = latest(name)
              const t = d?.timings[name]
              return (
                <tr key={name}>
                  <td style={styles.td}>{label}</td>
                  <td style={styles.td}>{t ? `≤ ${formatMs(t.p50)}` : '–'}</td>
                  <td style={styles.td}>{t ? `≤ ${formatMs(t.p95)}` : '–'}</td>
                  <td style={styles.td}>{t?.n ?? 0}</td>
                  <td style={styles.td}>{d ? shortDate(d.date) : '–'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <h3 style={styles.h3}>Recent errors</h3>
      {errors.length === 0 ? <p style={styles.note}>None recorded.</p> : (
        <div style={styles.scroll}>
          <table style={styles.table}>
            <thead>
              <tr>{['Error', 'Where', 'Source', 'Times', 'Last seen'].map((h) => <th key={h} style={styles.th}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {errors.slice(0, 10).map((e) => (
                <tr key={`${e.source}${e.name}${e.where}`}>
                  <td style={styles.td}>{e.name}</td>
                  <td style={{ ...styles.td, fontFamily: 'var(--font)' }}>{e.where}</td>
                  <td style={styles.td}>{e.source}</td>
                  <td style={styles.td}>{e.count}</td>
                  <td style={styles.td}>{new Date(e.lastAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

const styles = {
  wrap: { marginBottom: '40px' },
  h2: { fontSize: 'var(--text-xl)', fontWeight: '600', color: 'var(--text-strong)', marginBottom: '16px' },
  h3: { fontSize: 'var(--text-lg)', fontWeight: '600', color: 'var(--text)', margin: '24px 0 8px' },
  note: { fontSize: 'var(--text-md)', color: 'var(--text-muted)', margin: '12px 0' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px' },
  card: { background: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius)', padding: '20px' },
  cardTitle: { fontSize: 'var(--text-md)', fontWeight: '600', color: 'var(--text-muted)' },
  total: { fontSize: '24px', fontWeight: '600', color: 'var(--text-strong)', margin: '4px 0 14px' },
  muted: { fontSize: 'var(--text-md)', fontWeight: '500', color: 'var(--text-muted)' },
  bars: { display: 'flex', gap: '2px', height: '64px', borderBottom: '1px solid var(--border)' },
  barSlot: { flex: 1, height: '100%', display: 'flex', alignItems: 'flex-end' },
  bar: { width: '100%', background: 'var(--select)', borderRadius: '3px 3px 0 0' },
  axis: { display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-md)', color: 'var(--text-muted)', marginTop: '6px' },
  scroll: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', textAlign: 'left' },
  th: { padding: '8px 12px', fontSize: 'var(--text-md)', fontWeight: '600', color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' },
  td: { padding: '10px 12px', fontSize: 'var(--text-md)', color: 'var(--text)', borderBottom: '1px solid var(--border-subtle)', whiteSpace: 'nowrap' },
}
