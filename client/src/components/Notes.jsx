import { useState, useEffect, useRef } from 'react'
import { asNote } from '../utils/sharedValues'
import { getUserId, getUsername } from '../utils/roomId'
import RoleName from './room/RoleName'
import '../styles/notes.css'

const MY_ID = getUserId()

function loadPrivateNotes() {
  return localStorage.getItem(`mockpad-notes-${MY_ID}`) || ''
}
function savePrivateNotes(text) {
  localStorage.setItem(`mockpad-notes-${MY_ID}`, text)
}

// Single tabbed panel — "You" tab is editable, one tab per other user who has shared.
// Each tab label shows name + role.
export function NotesPanel({ sharedMap, myRole }) {
  const [myNotes, setMyNotes] = useState(loadPrivateNotes)
  const [isShared, setIsShared] = useState(false)
  const [othersNotes, setOthersNotes] = useState({}) // { [userId]: { name, role, text } }
  const [activeTab, setActiveTab] = useState(MY_ID)
  const notesTimerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (notesTimerRef.current) clearTimeout(notesTimerRef.current)
    }
  }, [])

  // Sync isShared on mount (in case user refreshed while shared)
  useEffect(() => {
    setIsShared(sharedMap.has(`sharedNotes-${MY_ID}`))
  }, [sharedMap])

  // Observe other users' shared notes
  useEffect(() => {
    function scan() {
      const next = {}
      sharedMap.forEach((value, key) => {
        if (!key.startsWith('sharedNotes-') || key === `sharedNotes-${MY_ID}`) return
        const uid = key.replace('sharedNotes-', '')
        const note = asNote(value)
        if (note) next[uid] = note
      })
      setOthersNotes(next)
    }

    function onMapChange(event) {
      event.changes.keys.forEach((change, key) => {
        if (!key.startsWith('sharedNotes-') || key === `sharedNotes-${MY_ID}`) return
        const uid = key.replace('sharedNotes-', '')
        const note = asNote(sharedMap.get(key))
        if (change.action === 'delete' || !note) {
          setOthersNotes(prev => {
            const next = { ...prev }
            delete next[uid]
            return next
          })
          setActiveTab(prev => prev === uid ? MY_ID : prev)
        } else {
          setOthersNotes(prev => ({ ...prev, [uid]: note }))
        }
      })
    }

    sharedMap.observe(onMapChange)
    scan()
    return () => sharedMap.unobserve(onMapChange)
  }, [sharedMap])

  function handleChange(e) {
    const text = e.target.value
    setMyNotes(text)
    savePrivateNotes(text)
    if (isShared) {
      if (notesTimerRef.current) clearTimeout(notesTimerRef.current)
      notesTimerRef.current = setTimeout(() => {
        sharedMap.set(`sharedNotes-${MY_ID}`, { name: getUsername(), role: myRole, text })
      }, 500)
    }
  }

  function handleShare() {
    if (notesTimerRef.current) clearTimeout(notesTimerRef.current)
    sharedMap.set(`sharedNotes-${MY_ID}`, { name: getUsername(), role: myRole, text: myNotes })
    setIsShared(true)
  }

  function handleUnshare() {
    if (notesTimerRef.current) clearTimeout(notesTimerRef.current)
    sharedMap.delete(`sharedNotes-${MY_ID}`)
    setIsShared(false)
  }

  const otherTabs = Object.entries(othersNotes)

  return (
    <div className="notes">
      <div className="notes-bar">
        <div className="notes-people">
          <button onClick={() => setActiveTab(MY_ID)} aria-pressed={activeTab === MY_ID} className="notes-tab">
            <span className="notes-name">You</span>
            <RoleName role={myRole} />
          </button>
          {otherTabs.map(([uid, note]) => (
            <button
              key={uid}
              onClick={() => setActiveTab(uid)}
              aria-pressed={activeTab === uid}
              className="notes-tab"
              title={note.name}
            >
              <span className="notes-name">{note.name}</span>
              <RoleName role={note.role} />
            </button>
          ))}
        </div>
        <button
          onClick={isShared ? handleUnshare : handleShare}
          className="button"
          title={isShared ? 'Everyone can read your notes. Make them private again' : 'Let everyone in the room read your notes'}
        >
          {isShared ? 'Unshare' : 'Share'}
        </button>
      </div>

      {activeTab === MY_ID ? (
        <textarea
          value={myNotes}
          onChange={handleChange}
          aria-label="Your notes"
          placeholder={isShared ? 'Visible to everyone in the room…' : 'Private. Use Share to let others see this…'}
          className="notes-text"
          spellCheck={false}
        />
      ) : (
        <pre className="notes-text notes-read-only" tabIndex={0}>{othersNotes[activeTab]?.text || '(empty)'}</pre>
      )}
    </div>
  )
}
