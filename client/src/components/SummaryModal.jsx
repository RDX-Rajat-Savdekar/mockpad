import { useState, useEffect, useRef } from 'react'
import ReactMarkdown from 'react-markdown'
import { findRound } from '../data/rounds'
import { recordProject } from './aicoding/round'
import { fenced, projectMarkdown } from '../utils/projectRecord'
import { sharedScorecards } from '../utils/scorecard'
import { asNote } from '../utils/sharedValues'
import { timerElapsed } from '../utils/timer'

function formatMs(ms) {
  const totalSec = Math.floor(Math.max(0, ms) / 1000)
  const m = Math.floor(totalSec / 60).toString().padStart(2, '0')
  const s = (totalSec % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}

function buildMarkdown({ roomId, interviewType, language, sharedMap, editor, peers }) {
  const totalMs = timerElapsed(sharedMap)
  const code = editor?.getValue() ?? ''
  const project = recordProject(sharedMap.doc)
  const notes = []
  sharedMap.forEach((value, key) => {
    const note = key.startsWith('sharedNotes-') && asNote(value)
    if (note?.text) notes.push(note)
  })
  const date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
  const participantLines = peers.map(p => `- **${p.isMe ? `${p.name} (you)` : p.name}** — ${p.role}`).join('\n')
  const notesSection = notes.length
    ? notes.map(n => `### ${n.name} · ${n.role}\n\n${n.text}`).join('\n\n---\n\n')
    : '_No shared notes._'

  const design = ['Requirements', 'Estimates'].flatMap((title) => {
    const text = sharedMap.doc.getText(title.toLowerCase()).toString().trim()
    return text ? [`## ${title}\n\n${text}\n\n---\n\n`] : []
  }).join('')
  const scorecards = sharedScorecards(sharedMap).map((card) => {
    const scores = findRound(card.round).scorecard.map(({ id, label }) => `- ${label}: ${card.scores[id] ? `${card.scores[id]} of 4` : 'not scored'}`)
    const comments = [card.strengths && `**Strengths:** ${card.strengths}`, card.workOn && `**Work on:** ${card.workOn}`].filter(Boolean)
    return `## Scorecard from ${card.from}\n\n${[scores.join('\n'), ...comments].join('\n\n')}\n\n---\n\n`
  }).join('')

  return `# MockPad — Interview Summary

**Date:** ${date}
**Room:** \`${roomId}\`
**Type:** ${interviewType}
**Language:** ${language}
**Duration:** ${formatMs(totalMs)}

---

## Participants

${participantLines || '_No participant data._'}

---

${project ? `${projectMarkdown(project)}\n\n---\n\n` : ''}${project && !code.trim() ? '' : `## Code\n\n${fenced(code || '(empty)', language)}\n\n---\n\n`}${design}${scorecards}## Notes

${notesSection}`.trim()
}

function downloadBlob(content, filename, type) {
  const blob = new Blob([content], { type })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export default function SummaryModal({ onClose, roomId, interviewType, language, sharedMap, editor, peers, wbApi }) {
  const [copied, setCopied]   = useState(false)
  const [svgDataUrl, setSvgDataUrl] = useState(null)  // for preview
  const [svgString, setSvgString]   = useState(null)  // for download
  const [wbFailed, setWbFailed]     = useState(false)
  const markdown = buildMarkdown({ roomId, interviewType, language, sharedMap, editor, peers })
  const slug = `mockpad-${roomId.slice(0, 8)}`

  const modalRef = useRef(null)

  useEffect(() => {
    const opener = document.activeElement
    modalRef.current.focus()
    return () => opener?.focus()
  }, [])

  // Generate SVG from current Excalidraw state
  useEffect(() => {
    if (!wbApi) return
    let url
    let closed = false
    let started = false

    // A whiteboard that has only just loaded fills with the shared drawing a moment later.
    const unsubscribe = wbApi.onChange(exportDrawing)
    exportDrawing()

    function exportDrawing() {
      const elements = wbApi.getSceneElements()
      if (started || !elements.length) return
      started = true
      import('@excalidraw/excalidraw').then(({ exportToSvg }) => exportToSvg({
        elements,
        appState: {
          ...wbApi.getAppState(),
          exportWithDarkMode: false, // true would invert the board's colours,
          exportBackground: true,
        },
        files: wbApi.getFiles(),
      })).then(svgEl => {
        if (closed) return
        // Set a white-ish background so it looks good as a preview
        svgEl.setAttribute('style', 'background:#1e1f26')
        const str = new XMLSerializer().serializeToString(svgEl)
        setSvgString(str)
        const blob = new Blob([str], { type: 'image/svg+xml' })
        url = URL.createObjectURL(blob)
        setSvgDataUrl(url)
      }).catch(() => setWbFailed(true))
    }

    return () => {
      unsubscribe()
      closed = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [wbApi])

  function handleCopy() {
    navigator.clipboard.writeText(markdown)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function handleDownload() {
    downloadBlob(markdown, `${slug}.md`, 'text/markdown')
    if (svgString) {
      setTimeout(() => downloadBlob(svgString, `${slug}-whiteboard.svg`, 'image/svg+xml'), 200)
    }
  }

  const hasWhiteboard = !!svgDataUrl
  const wbStatus = wbFailed
    ? 'The whiteboard could not be added. Close this summary and open it again to retry.'
    : !wbApi && 'Loading whiteboard…'

  return (
    <div style={styles.backdrop} onClick={onClose}>
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label="Session summary"
        tabIndex={-1}
        style={styles.modal}
        onClick={e => e.stopPropagation()}
        onKeyDown={e => e.key === 'Escape' && onClose()}
      >

        <div style={styles.header}>
          <span style={styles.title}>Session summary</span>
          <button onClick={onClose} style={styles.closeBtn} aria-label="Close summary">✕</button>
        </div>

        {/* Tab-like split: markdown on top, whiteboard preview below */}
        <div style={styles.scrollArea}>

          <div style={styles.mdSection}>
            <ReactMarkdown components={mdComponents}>{markdown}</ReactMarkdown>
          </div>

          {wbStatus && <p role="status" style={styles.wbStatus}>{wbStatus}</p>}

          {hasWhiteboard && (
            <>
              <div style={styles.wbDivider}>
                <span style={styles.wbLabel}>Whiteboard</span>
              </div>
              <div style={styles.wbPreview}>
                <img
                  src={svgDataUrl}
                  alt="Whiteboard snapshot"
                  style={styles.wbImg}
                />
              </div>
            </>
          )}

        </div>

        <div style={styles.actions}>
          <button onClick={handleCopy} style={styles.copyBtn}>
            {copied ? '✓ Copied' : 'Copy markdown'}
          </button>
          <button onClick={handleDownload} style={styles.downloadBtn}>
            {hasWhiteboard ? 'Download .md + .svg' : 'Download .md'}
          </button>
        </div>

      </div>
    </div>
  )
}

const mdComponents = {
  h1: ({ children }) => <h1 style={{ fontSize: '18px', fontWeight: 'bold', color: '#e0e0e0', margin: '0 0 16px 0', paddingBottom: '8px', borderBottom: '1px solid #333' }}>{children}</h1>,
  h2: ({ children }) => <h2 style={{ fontSize: '14px', fontWeight: 'bold', margin: '20px 0 10px 0', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#888' }}>{children}</h2>,
  h3: ({ children }) => <h3 style={{ fontSize: '13px', fontWeight: 'bold', color: '#7ab3f5', margin: '14px 0 6px 0' }}>{children}</h3>,
  p: ({ children }) => <p style={{ fontSize: '13px', color: '#bbb', lineHeight: '1.6', margin: '0 0 10px 0' }}>{children}</p>,
  strong: ({ children }) => <strong style={{ color: '#d4d4d4', fontWeight: 'bold' }}>{children}</strong>,
  // Only a fenced block ends in a line break.
  code: ({ children }) => !String(children).endsWith('\n')
    ? <code style={{ background: '#2a2a2a', color: '#ce9178', padding: '1px 5px', borderRadius: '3px', fontSize: '12px', fontFamily: 'var(--font)' }}>{children}</code>
    : <pre style={{ background: '#141414', border: '1px solid #333', borderRadius: '6px', padding: '12px 14px', overflowX: 'auto', margin: '10px 0' }}><code style={{ color: '#d4d4d4', fontSize: '12px', fontFamily: 'var(--font)', lineHeight: '1.6' }}>{children}</code></pre>,
  hr: () => <hr style={{ border: 'none', borderTop: '1px solid #2a2a2a', margin: '16px 0' }} />,
  ul: ({ children }) => <ul style={{ margin: '6px 0 10px 0', paddingLeft: '18px' }}>{children}</ul>,
  li: ({ children }) => <li style={{ fontSize: '13px', color: '#bbb', lineHeight: '1.6', marginBottom: '4px' }}>{children}</li>,
  em: ({ children }) => <em style={{ color: '#888', fontStyle: 'italic' }}>{children}</em>,
}

const styles = {
  backdrop: {
    position: 'fixed', inset: 0,
    background: 'rgba(0,0,0,0.65)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    zIndex: 7500,
    animation: 'fadeInUp 0.2s ease both',
  },
  modal: {
    background: '#1e1e1e',
    border: '1px solid #3a3a3a',
    borderRadius: '12px',
    width: '100%',
    maxWidth: '680px',
    maxHeight: '85vh',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 20px 60px rgba(0,0,0,0.7)',
    outline: 'none',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px 20px',
    borderBottom: '1px solid #333',
    flexShrink: 0,
  },
  title: {
    fontSize: '15px', fontWeight: 'bold',
    color: '#e0e0e0', fontFamily: 'var(--font)',
  },
  closeBtn: {
    background: 'none', border: 'none',
    color: '#999', fontSize: '16px',
    cursor: 'pointer', padding: '2px 6px',
  },
  scrollArea: {
    flex: 1,
    overflowY: 'auto',
    background: '#181818',
  },
  mdSection: {
    padding: '20px 24px',
  },
  wbDivider: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '0 24px',
    marginBottom: '0',
  },
  wbLabel: {
    fontSize: '10px',
    fontWeight: 'bold',
    color: '#999',
    textTransform: 'uppercase',
    letterSpacing: '0.1em',
    fontFamily: 'var(--font)',
    background: '#181818',
    padding: '0 8px 0 0',
    flexShrink: 0,
  },
  wbStatus: { padding: '0 24px 20px', color: '#999', fontSize: '12px', fontFamily: 'var(--font)' },
  wbPreview: {
    margin: '12px 24px 24px',
    border: '1px solid #2a2a2a',
    borderRadius: '8px',
    overflow: 'hidden',
    background: '#1e1f26',
  },
  wbImg: {
    display: 'block',
    width: '100%',
    height: 'auto',
    maxHeight: '320px',
    objectFit: 'contain',
  },
  actions: {
    display: 'flex',
    gap: '10px',
    padding: '14px 20px',
    borderTop: '1px solid #333',
    flexShrink: 0,
  },
  copyBtn: {
    flex: 1,
    background: '#252525', border: '1px solid #444',
    borderRadius: '6px', color: '#d4d4d4',
    fontSize: '13px', padding: '9px',
    cursor: 'pointer', fontFamily: 'var(--font)',
    transition: 'background 0.15s',
  },
  downloadBtn: {
    flex: 1,
    background: '#0e7a0e', border: 'none',
    borderRadius: '6px', color: '#fff',
    fontSize: '13px', fontWeight: 'bold', padding: '9px',
    cursor: 'pointer', fontFamily: 'var(--font)',
    transition: 'background 0.15s',
  },
}
