import { useEffect, useRef, useState } from 'react'
import ConfirmDialog from '../ConfirmDialog'
import { STORAGE_PROBLEMS } from '../../utils/browserStore'
import { downloadText } from '../../utils/download'
import {
  cleanStory, deleteStory, emptyStory, exportStories, importStories, loadStories, saveStory,
  MAX_FIELD, MAX_FILE_BYTES, MAX_TITLE, STORY_FIELDS, STORY_TAGS,
} from '../../utils/stories'
import '../../styles/rounds.css'

const DRAFT_KEY = 'mockpad-story-draft'

function readDraft() {
  try { return cleanStory(JSON.parse(sessionStorage.getItem(DRAFT_KEY))) } catch { return null }
}
function writeDraft(story) {
  try {
    if (story) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(story))
    else sessionStorage.removeItem(DRAFT_KEY)
  } catch { /* the story is still on the page */ }
}

function importMessage({ error, problem, added, already, skipped }) {
  if (error) return { error }
  if (problem) return { error: STORAGE_PROBLEMS[problem] }
  const parts = [`Added ${added} ${added === 1 ? 'story' : 'stories'}.`]
  if (already) parts.push(`${already} already here.`)
  if (skipped) parts.push(`${skipped} skipped because they were empty, damaged or over the limit.`)
  return { text: parts.join(' ') }
}

// Used on the stories page and, privately, by the candidate in a room. Nothing here
// is given the shared document, so a story cannot reach it.
export default function StoryBank({ inRoom }) {
  const [{ stories, damaged }, setLoaded] = useState(loadStories)
  const [editing, setEditing] = useState(readDraft)
  const [deleting, setDeleting] = useState(null)
  const [tag, setTag] = useState(null)
  const [message, setMessage] = useState(null) // { text } | { error }

  useEffect(() => {
    const reload = () => setLoaded(loadStories())
    window.addEventListener('storage', reload)
    return () => window.removeEventListener('storage', reload)
  }, [])

  function finish(problem, text) {
    setLoaded(loadStories())
    setMessage(problem ? { error: STORAGE_PROBLEMS[problem] } : { text })
  }

  async function handleImport(e) {
    const file = e.target.files[0]
    e.target.value = '' // so the same file can be chosen again
    if (!file) return
    if (file.size > MAX_FILE_BYTES) {
      setMessage({ error: 'That file is too large to be a MockPad story file.' })
      return
    }
    try {
      setMessage(importMessage(importStories(await file.text())))
    } catch {
      setMessage({ error: 'That file could not be read. Try choosing it again.' })
    }
    setLoaded(loadStories())
  }

  if (editing) {
    return (
      <StoryForm
        inRoom={inRoom}
        story={editing}
        onSave={(story) => {
          const problem = saveStory(story)
          if (problem) return problem
          writeDraft(null)
          setEditing(null)
          finish(null, 'Story saved.')
          return null
        }}
        onCancel={() => {
          writeDraft(null)
          setEditing(null)
        }}
      />
    )
  }

  const shown = tag ? stories.filter((story) => story.tags.includes(tag)) : stories
  const missing = STORY_TAGS.filter((name) => !stories.some((story) => story.tags.includes(name)))

  return (
    <div className={inRoom ? 'rd' : 'rd rd-page'} role="region" aria-label="Your stories">
      <p className="rd-muted">
        {inRoom && 'Only you can see these. '}
        Stories are kept only in this browser, and clearing its data removes them. Export a copy to keep them safe.
      </p>
      {damaged && (
        <p role="alert" className="rd-error">
          Your saved stories could not be read. Import an exported copy to get them back. The damaged data is kept aside, not deleted.
        </p>
      )}

      <div className="rd-row">
        <button className="rd-btn rd-main" onClick={() => { setMessage(null); setEditing(emptyStory()) }}>Add a story</button>
        <button
          className="rd-btn"
          disabled={!stories.length}
          onClick={() => downloadText(exportStories(stories), 'mockpad-stories.json', 'application/json')}
        >
          Export
        </button>
        <label className="rd-file">
          Import<input type="file" accept=".json,application/json" onChange={handleImport} />
        </label>
      </div>
      {message && <p role={message.error ? 'alert' : 'status'} className={message.error && 'rd-error'}>{message.error ?? message.text}</p>}

      {stories.length === 0 ? (
        <p>No stories yet. Eight to ten real situations cover most questions. Start with one you are proud of.</p>
      ) : (
        <>
          <div className="rd-row" role="group" aria-label="Show stories about">
            {STORY_TAGS.map((name) => (
              <button key={name} className="rd-tag" aria-pressed={tag === name} onClick={() => setTag(tag === name ? null : name)}>{name}</button>
            ))}
          </div>
          {shown.length === 0 ? <p>No story about {tag} yet.</p> : (
            <ul className="rd-list">
              {shown.map((story) => (
                <li key={story.id}>
                  <details>
                    <summary><strong>{story.title}</strong> <span className="rd-muted">{story.tags.join(', ')}</span></summary>
                    <div>
                      <dl>
                        {STORY_FIELDS.filter(({ id }) => story[id].trim()).map(({ id, label }) => (
                          <div key={id}><dt>{label}</dt><dd className="rd-text">{story[id]}</dd></div>
                        ))}
                      </dl>
                      <div className="rd-row" style={{ marginTop: 'var(--space-2)' }}>
                        <button className="rd-btn" onClick={() => { setMessage(null); setEditing(story) }}>Edit</button>
                        <button className="rd-btn" onClick={() => setDeleting(story)}>Delete</button>
                      </div>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
          {!tag && missing.length > 0 && <p className="rd-muted">Nothing tagged yet for: {missing.join(', ')}.</p>}
        </>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete this story?"
          message={`“${deleting.title}” will be removed from this browser. Export first if you want a copy.`}
          confirmLabel="Delete story"
          onConfirm={() => {
            finish(deleteStory(deleting.id), 'Story deleted.')
            setDeleting(null)
          }}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  )
}

function StoryForm({ story: start, inRoom, onSave, onCancel }) {
  const [story, setStory] = useState(start)
  const [error, setError] = useState(null)
  const [leaving, setLeaving] = useState(false)
  const titleRef = useRef(null)
  useEffect(() => { titleRef.current.focus() }, [])

  function change(fields) {
    const next = { ...story, ...fields }
    setStory(next)
    setError(null)
    writeDraft(next) // a refresh brings an unsaved story back
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!story.title.trim()) {
      setError('Give the story a short title so you can find it.')
      titleRef.current.focus()
      return
    }
    const problem = onSave(story)
    if (problem) setError(`This story is not saved yet. ${STORAGE_PROBLEMS[problem]}`)
  }

  return (
    <>
    <form className={inRoom ? 'rd' : 'rd rd-page'} onSubmit={handleSubmit} noValidate aria-label="Story">
      {inRoom && <p className="rd-muted">Only you can see this.</p>}
      <label className="rd-field">
        <span>Title</span>
        <input ref={titleRef} value={story.title} maxLength={MAX_TITLE} onChange={(e) => change({ title: e.target.value })} />
      </label>
      {STORY_FIELDS.map(({ id, label, hint }) => (
        <label key={id} className="rd-field">
          <span>{label}</span>
          <small>{hint}</small>
          <textarea value={story[id]} maxLength={MAX_FIELD} onChange={(e) => change({ [id]: e.target.value })} />
        </label>
      ))}
      <fieldset className="rd-tags">
        <legend>Good for questions about</legend>
        {STORY_TAGS.map((name) => (
          <label key={name}>
            <input
              type="checkbox"
              checked={story.tags.includes(name)}
              onChange={(e) => change({ tags: STORY_TAGS.filter((other) => (other === name ? e.target.checked : story.tags.includes(other))) })}
            />
            {name}
          </label>
        ))}
      </fieldset>
      {error && <p role="alert" className="rd-error">{error}</p>}
      <div className="rd-row">
        <button type="submit" className="rd-btn rd-main">Save story</button>
        <button type="button" className="rd-btn" onClick={() => (story === start && !readDraft() ? onCancel() : setLeaving(true))}>Cancel</button>
      </div>
    </form>
    {leaving && (
      <ConfirmDialog
        title="Discard your changes?"
        message="What you typed since the last save will be lost."
        confirmLabel="Discard changes"
        onConfirm={onCancel}
        onCancel={() => setLeaving(false)}
      />
    )}
    </>
  )
}
