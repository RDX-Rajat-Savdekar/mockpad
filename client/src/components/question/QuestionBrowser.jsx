import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { QUESTION_TYPES } from '../../data/interviewGuides'
import { loadQuestionFile, useQuestionFile } from '../../hooks/useQuestionFile'
import LoadState from './LoadState'

const DIFFICULTIES = ['easy', 'medium', 'hard', 'unknown']
const ALL_TYPES = Object.keys(QUESTION_TYPES)

// `types` are the kinds of question on offer, `children` a next step shown in place of the list.
export default function QuestionBrowser({ title = 'Choose a question', types = ALL_TYPES, startType = '', onChoose, onClose, children }) {
  const { data: all, failed, retry } = useQuestionFile('index')
  const questions = useMemo(() => all?.filter((q) => types.includes(q.type)), [all, types])
  const [query, setQuery] = useState('')
  const [type, setType] = useState(startType)
  const [difficulty, setDifficulty] = useState('')
  const [company, setCompany] = useState('')
  const [active, setActive] = useState(0)
  const [opening, setOpening] = useState({}) // { id, failed }
  const dialogRef = useRef(null)
  const searchRef = useRef(null)
  const listRef = useRef(null)

  // A layout effect, because close() can only hand focus back while the dialog is still in the page.
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    searchRef.current.focus()
    return () => dialog.close()
  }, [])

  const companies = useMemo(
    () => [...new Set((questions ?? []).flatMap((q) => q.companies))].sort(),
    [questions],
  )

  const matches = useMemo(() => {
    const phrase = query.trim().toLowerCase()
    const words = phrase.split(/\s+/)
    const startsWithPhrase = (q) => q.title.toLowerCase().startsWith(phrase)
    const found = (questions ?? []).filter((q) => {
      if (type && q.type !== type) return false
      if (difficulty && q.difficulty !== difficulty) return false
      if (company && !q.companies.includes(company)) return false
      const text = [q.title, QUESTION_TYPES[q.type]?.label, ...q.topics, ...q.companies, q.source ?? ''].join(' ').toLowerCase()
      return words.every((word) => text.includes(word))
    })
    return found.sort((a, b) => startsWithPhrase(b) - startsWithPhrase(a))
  }, [questions, query, type, difficulty, company])

  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [active, matches])

  function filter(setter) {
    return (e) => {
      setter(e.target.value)
      setActive(0)
    }
  }

  function clearFilters() {
    setQuery('')
    setType('')
    setDifficulty('')
    setCompany('')
    setActive(0)
  }

  async function choose(id) {
    if (opening.id && !opening.failed) return
    setOpening({ id })
    let question
    try {
      question = await loadQuestionFile(`prompt/${id}`)
    } catch {
      setOpening({ id, failed: true })
      return
    }
    if (!dialogRef.current) return // closed while loading
    setOpening({})
    onChoose(question)
  }

  function handleSearchKey(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive(Math.max(0, Math.min(matches.length - 1, active + step)))
    } else if (e.key === 'Enter' && matches[active]) {
      // Otherwise the same key press also activates the button the next screen focuses.
      e.preventDefault()
      choose(matches[active].id)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-label="Choose a question"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      style={styles.dialog}
    >
      <div style={styles.header}>
        <span style={styles.title}>{title}</span>
        <button onClick={onClose} aria-label="Close" style={styles.closeBtn}>✕</button>
      </div>

      {children ?? (
        <>
          <div style={styles.filters}>
            <input
              ref={searchRef}
              role="combobox"
              aria-expanded="true"
              aria-controls="question-list"
              aria-activedescendant={matches[active] && `question-${matches[active].id}`}
              aria-label="Search questions"
              placeholder="Search title, topic or company"
              value={query}
              onChange={filter(setQuery)}
              onKeyDown={handleSearchKey}
              style={styles.search}
            />
            <select aria-label="Type" value={type} onChange={filter(setType)} style={styles.select}>
              <option value="">All types</option>
              {types.map((id) => <option key={id} value={id}>{QUESTION_TYPES[id].label}</option>)}
            </select>
            <select aria-label="Difficulty" value={difficulty} onChange={filter(setDifficulty)} style={styles.select}>
              <option value="">Any difficulty</option>
              {DIFFICULTIES.map((d) => <option key={d} value={d}>{d === 'unknown' ? 'not rated' : d}</option>)}
            </select>
            <select aria-label="Company" value={company} onChange={filter(setCompany)} style={styles.select}>
              <option value="">All companies</option>
              {companies.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {!questions ? (
            <div style={styles.message}><LoadState failed={failed} retry={retry} what="the questions" /></div>
          ) : matches.length === 0 ? (
            <div style={styles.message}>
              <p style={{ marginBottom: '10px' }}>No questions match.</p>
              <button onClick={clearFilters} style={styles.btn}>Clear search and filters</button>
            </div>
          ) : (
            <div ref={listRef} id="question-list" role="listbox" aria-label="Questions" style={styles.list}>
              {matches.map((q, i) => (
                <div
                  key={q.id}
                  id={`question-${q.id}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => i !== active && setActive(i)}
                  onClick={() => choose(q.id)}
                  style={styles.row(i === active)}
                >
                  <span style={styles.rowTitle}>{q.title}</span>
                  <span style={styles.rowMeta}>
                    {[
                      q.source && `by ${q.source}`,
                      q.hasGuide && 'has notes',
                      q.companies.slice(0, 2).join(', ') + (q.companies.length > 2 ? ` +${q.companies.length - 2}` : ''),
                      q.difficulty !== 'unknown' && q.difficulty,
                      QUESTION_TYPES[q.type]?.label,
                    ].filter(Boolean).join(' · ')}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div style={styles.footer} role="status">
            {opening.failed ? (
              <span style={styles.warning}>Could not load that question. Check your connection, then choose it again.</span>
            ) : opening.id ? 'Loading the question…' : (
              <>
                <span>{questions ? `${matches.length} of ${questions.length}` : ''}</span>
                <span>↑ ↓ to move · Enter to choose · Esc to close</span>
              </>
            )}
          </div>
        </>
      )}
    </dialog>
  )
}

const control = {
  background: 'var(--control)', color: 'var(--text)', border: '1px solid var(--border-control)', borderRadius: 'var(--radius)',
  padding: '6px 12px', fontSize: 'var(--text-md)', fontFamily: 'var(--font)',
}

const styles = {
  dialog: {
    margin: 'auto', width: 'min(760px, calc(100vw - 32px))', maxHeight: 'min(600px, calc(100vh - 32px))',
    flexDirection: 'column', display: 'flex', padding: 0, overflow: 'hidden',
    background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 'var(--radius)',
    boxShadow: '0 0 0 100vmax rgb(0 0 0 / 0.6)', fontFamily: 'var(--font)',
  },
  header: { display: 'flex', alignItems: 'center', padding: '12px 16px', background: 'var(--surface-bar)', borderBottom: '1px solid var(--border)' },
  title: { flex: 1, fontSize: 'var(--text-lg)', fontWeight: 600, color: 'var(--text-strong)' },
  closeBtn: { background: 'none', border: 'none', color: 'var(--text)', fontSize: 'var(--text-lg)', cursor: 'pointer', padding: '2px 6px' },
  filters: { display: 'flex', flexWrap: 'wrap', gap: '6px', padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)' },
  search: { ...control, flex: '1 1 220px', minWidth: 0 },
  select: control,
  list: { height: '400px', overflow: 'auto', padding: '4px 0' },
  message: { height: '400px', padding: '16px 14px', fontSize: 'var(--text-md)', color: 'var(--text-muted)' },
  row: (active) => ({
    display: 'flex', gap: '12px', alignItems: 'baseline', padding: '8px 16px', cursor: 'pointer',
    background: active ? 'var(--row-active)' : 'none', boxShadow: active ? 'inset 2px 0 var(--select)' : 'none',
  }),
  rowTitle: { flex: 1, minWidth: 0, fontSize: 'var(--text-md)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  rowMeta: { flexShrink: 0, fontSize: 'var(--text-xs)', color: 'var(--text-muted)' },
  footer: {
    display: 'flex', justifyContent: 'space-between', gap: '12px', padding: '8px 16px',
    background: 'var(--surface-raised)', borderTop: '1px solid var(--border-subtle)', fontSize: 'var(--text-xs)', color: 'var(--text-muted)',
  },
  btn: { ...control, cursor: 'pointer', padding: '6px 12px' },
  warning: { color: 'var(--warn-text)' },
}
