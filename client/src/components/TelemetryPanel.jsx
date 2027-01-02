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

const ROOM_STEPS = [
  ['Opened a room', () => true],
  ['Two or more people', (s) => s.people > 1],
  ['Wrote code or drew', (s) => s.steps.includes('code') || s.steps.includes('board')],
  ['Ran code', (s) => s.steps.includes('ran')],
  ['Filled in a scorecard', (s) => s.steps.includes('scored')],
]
const INTERVIEW_STEPS = [
  ['Started an interview', () => true],
  ['Answered once', (s) => s.answers >= 1],
  ['Answered five times', (s) => s.answers >= 5],
  ['Got their report', (s) => s.steps.includes('report')],
]
const STEP_NAMES = {
  question: 'picked a question', code: 'wrote code', ran: 'ran code', board: 'drew', scored: 'scorecard',
  together: 'together', answered: 'answered', talked: 'answered 5 times', helper: 'asked the helper', report: 'got the report',
}
const SOURCES = { direct: 'a link or typed address', google: 'Google', github: 'GitHub', linkedin: 'LinkedIn', social: 'social media or chat', other: 'other sites' }

const PAGES = { home: 'Homepage', room: 'Room', interview: 'AI interview', stories: 'Stories', history: 'History', videos: 'Videos' }
const CLICKS = {
  create_room: 'Create room', access_code: 'Access code link', join_room: 'Join room', ai_round: 'AI interview round on the homepage', round_card: 'Turned over a round card', start_round: 'Started a round card',
  video: 'Interview Labs video', qbank: 'QBank link', run_code: 'Run code', copy_link: 'Copy room link', start_interview: 'Start AI interview', browse_qbank: 'Browse QBank',
  hint: 'Hint', pause_and_ask: 'Pause and ask', draw_this: 'Draw this', end_interview: 'End AI interview', save_pdf: 'Save as PDF', view: 'View menu', tour_skip: 'Skipped the tour', tour_done: 'Finished the tour', round_guide: 'Read a round guide',
}
const TIME_STEP_S = 10

const formatTime = (s) => (s < 60 ? `${Math.round(s)} s` : s < 3600 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`)
const dayOf = (at) => new Date(at).toISOString().slice(0, 10)
const minutesOf = (sessions) => {
  const all = sessions.map((s) => s.ms / 60_000).sort((a, b) => a - b)
  return all.length ? Math.round(all[Math.floor(all.length / 2)]) : 0
}

function Progress({ title, sessions, steps }) {
  return (
    <figure style={styles.card}>
      <figcaption style={styles.cardTitle}>{title}</figcaption>
      {sessions.length === 0 ? <p style={styles.note}>None recorded yet.</p> : <>
        <ol style={styles.steps}>
          {steps.map(([label, reached]) => {
            const n = sessions.filter(reached).length
            return (
              <li key={label}>
                <div style={styles.stepText}><span>{label}</span><span>{n} · {Math.round((n / sessions.length) * 100)}%</span></div>
                <div style={styles.track}><div style={{ ...styles.fill, width: `${(n / sessions.length) * 100}%` }} /></div>
              </li>
            )
          })}
        </ol>
        <p style={styles.note}>Typical length: {minutesOf(sessions) < 1 ? 'under a minute' : `${minutesOf(sessions)} min`}.</p>
      </>}
    </figure>
  )
}

const formatMs = (ms) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`)
const shortDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
  month: 'short', day: 'numeric', timeZone: 'UTC',
})

function DailyBars({ title, days, value, unit, headline }) {
  const values = days.map(value)
  const max = Math.max(...values, 1)
  const total = values.reduce((a, b) => a + b, 0)
  return (
    <figure style={styles.card}>
      <figcaption style={styles.cardTitle}>{title}</figcaption>
      <div style={styles.total}>{headline?.[0] ?? total} <span style={styles.muted}>{headline?.[1] ?? `in ${days.length} days`}</span></div>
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

  const { days, errors, sessions = [] } = data
  const sum = (name) => days.reduce((n, d) => n + (d.counts[name] ?? 0), 0)
  const rooms = sessions.filter((s) => s.kind === 'room')
  const talks = sessions.filter((s) => s.kind === 'interview')
  const from = Object.entries(SOURCES).map(([id, label]) => [label, sum(`from_${id}`)]).filter(([, n]) => n).sort((a, b) => b[1] - a[1])
  const clicks = Object.entries(CLICKS).map(([id, label]) => [label, sum(`click_${id}`)]).filter(([, n]) => n).sort((a, b) => b[1] - a[1])
  const runs = sum('run_ok') + sum('run_unavailable')
  const latest = (name) => days.findLast((d) => d.timings[name])

  async function download() {
    try {
      const res = await fetch(`${API_BASE}/api/admin/telemetry?all`, { headers: { 'x-passkey': passkey } })
      if (!res.ok) throw new Error(`status ${res.status}`)
      const url = URL.createObjectURL(await res.blob())
      const link = Object.assign(document.createElement('a'), { href: url, download: `mockpad-numbers-${dayOf(Date.now())}.json` })
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch {
      setFailed(true)
    }
  }

  return (
    <section style={styles.wrap}>
      <div style={styles.head}>
        <h2 style={{ ...styles.h2, margin: 0 }}>People and progress</h2>
        <button type="button" onClick={download} style={styles.button}>Download 90 days</button>
      </div>
      <div style={styles.grid}>
        <DailyBars title="Visitors each day" unit="visitors" days={days} value={(d) => d.counts.visitor ?? 0} headline={[sum('visitor_new'), `new in ${days.length} days`]} />
        <DailyBars title="Sessions each day" unit="sessions" days={days} value={(d) => sessions.filter((s) => dayOf(s.at) === d.date).length} />
        <Progress title="Rooms: how far they got" sessions={rooms} steps={ROOM_STEPS} />
        <Progress title="AI interviews: how far they got" sessions={talks} steps={INTERVIEW_STEPS} />
      </div>
      <p style={styles.note}>
        A visitor is one browser on one day. {sum('page_interview')} page views were of the AI interview and {sum('page_home')} of the homepage.
        {from.length > 0 && ` People came from ${from.map(([label, n]) => `${label} (${n})`).join(', ')}.`}
      </p>

      <div style={{ ...styles.grid, marginTop: '20px' }}>
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>Time on each page</h3>
          <table style={styles.table}>
            <thead><tr>{['Page', 'Visits', 'Each visit', 'Together'].map((h) => <th key={h} style={styles.th}>{h}</th>)}</tr></thead>
            <tbody>
              {Object.entries(PAGES).map(([id, label]) => {
                const visits = sum(`page_${id}`)
                const time = sum(`time_${id}`) * TIME_STEP_S
                return (
                  <tr key={id}>
                    <td style={styles.td}>{label}</td>
                    <td style={styles.td}>{visits}</td>
                    <td style={styles.td}>{visits && time ? formatTime(time / visits) : '–'}</td>
                    <td style={styles.td}>{time ? formatTime(time) : '–'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>What people click</h3>
          {clicks.length === 0 ? <p style={styles.note}>None recorded yet.</p> : (
            <ol style={styles.steps}>
              {clicks.map(([label, n]) => (
                <li key={label}>
                  <div style={styles.stepText}><span>{label}</span><span>{n}</span></div>
                  <div style={styles.track}><div style={{ ...styles.fill, width: `${(n / clicks[0][1]) * 100}%` }} /></div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
      <p style={styles.note}>Time stops counting after two minutes without the mouse or keyboard, so a long spoken answer can be missing from it.</p>

      <h3 style={styles.h3}>Latest sessions</h3>
      {sessions.length === 0 ? <p style={styles.note}>None recorded yet. A room is added 10 minutes after everybody has left.</p> : (
        <div style={styles.scroll}>
          <table style={styles.table}>
            <thead>
              <tr>{['When', 'What', 'Round', 'Minutes', 'People at once', 'What they did'].map((h) => <th key={h} style={styles.th}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {sessions.slice(-20).reverse().map((s, i) => (
                <tr key={`${s.at}${i}`}>
                  <td style={styles.td}>{new Date(s.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</td>
                  <td style={styles.td}>{s.kind === 'interview' ? 'AI interview' : 'Room'}</td>
                  <td style={styles.td}>{s.round.replaceAll('-', ' ') || '–'}</td>
                  <td style={styles.td}>{s.ms < 60_000 ? '< 1' : Math.round(s.ms / 60_000)}</td>
                  <td style={styles.td}>{s.people}</td>
                  <td style={{ ...styles.td, whiteSpace: 'normal' }}>{s.steps.map((step) => STEP_NAMES[step] ?? step).join(', ') || 'only looked'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 style={{ ...styles.h2, marginTop: '40px' }}>Usage and speed</h2>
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
  head: { display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' },
  button: { padding: '8px 14px', borderRadius: 'var(--radius)', border: '1px solid var(--border)', background: 'var(--surface-raised)', color: 'var(--text)', font: 'inherit', fontSize: 'var(--text-md)', cursor: 'pointer' },
  steps: { listStyle: 'none', margin: '12px 0 0', padding: 0, display: 'grid', gap: '10px' },
  stepText: { display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: 'var(--text-md)', color: 'var(--text)' },
  track: { height: '6px', marginTop: '4px', borderRadius: '3px', background: 'var(--border-subtle)' },
  fill: { height: '100%', borderRadius: '3px', background: 'var(--select)' },
  h2: { fontSize: 'var(--text-xl)', fontWeight: '600', color: 'var(--text-strong)', marginBottom: '16px' },
  h3: { fontSize: 'var(--text-lg)', fontWeight: '600', color: 'var(--text)', margin: '24px 0 8px' },
  note: { fontSize: 'var(--text-md)', color: 'var(--text-muted)', margin: '12px 0' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: '20px' },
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
