import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import PageBar from '../components/PageBar'
import QBankLinks from '../components/QBankLinks'
import RoomPreview from '../components/RoomPreview'
import RoundCards from '../components/RoundCards'
import VideoList from '../components/VideoList'
import { INTERVIEW_ROUNDS } from '../data/interview/questions'
import { roundPath } from '../data/rounds/list'
import { VIDEOS } from '../data/videos'
import { generateRoomId, setUsername, getUsername } from '../utils/roomId'
import { parseRoomInput } from '../utils/roomLink'
import '../styles/home.css'

export default function Home() {
  const navigate = useNavigate()
  const { notice, savedCopy, unsaved } = useLocation().state ?? {}
  const [name, setName] = useState(getUsername)
  const [room, setRoom] = useState('')
  const [error, setError] = useState(null) // { field: 'name' | 'room', message }
  const nameRef = useRef(null)
  const roomRef = useRef(null)

  function fail(field, message) {
    setError({ field, message })
    const input = field === 'name' ? nameRef : roomRef
    input.current.focus()
  }

  function enterRoom(path) {
    if (!name.trim()) {
      fail('name', 'Enter your name so others in the room know who you are.')
      return
    }
    setUsername(name)
    navigate(path)
  }

  function handleCreate(e) {
    e.preventDefault()
    enterRoom(`/room/${generateRoomId()}?lang=python&type=leetcode`)
  }

  function handleJoin(e) {
    e.preventDefault()
    if (!room.trim()) {
      fail('room', 'Paste a room link or ID first.')
      return
    }
    const path = parseRoomInput(room)
    if (!path) {
      fail('room', 'That is not a room link or ID. Use Copy link in the room, then paste it here.')
      return
    }
    enterRoom(path)
  }

  // Loaded only when a copy could not be kept, which is rare.
  async function downloadCopy() {
    const [{ sessionMarkdown }, { downloadText }] = await Promise.all([import('../utils/sessions'), import('../utils/download')])
    downloadText(sessionMarkdown(unsaved), 'mockpad-session.md', 'text/markdown')
  }

  function fieldProps(field) {
    const invalid = error?.field === field
    return {
      id: field,
      autoComplete: 'off',
      'aria-invalid': invalid,
      'aria-describedby': invalid ? `${field}-error` : undefined,
    }
  }

  function errorFor(field) {
    if (error?.field !== field) return null
    return <p id={`${field}-error`} role="alert" className="home-error">{error.message}</p>
  }

  return (
    <div className="home">
      <PageBar home />

      <main className="home-main">
        {notice && (
          <div role="status" className="home-notice">
            <p>
              {notice}{' '}
              {savedCopy && <>A copy is saved in this browser. <Link to="/history">Open history</Link></>}
              {unsaved && 'This browser could not save a copy. Download it now, because leaving this page loses it.'}
            </p>
            {unsaved && <button onClick={downloadCopy}>Download copy</button>}
          </div>
        )}
        <section>
          <h2>Interview room</h2>
          <form onSubmit={handleCreate} noValidate className="home-row">
            <label htmlFor="name">Your name</label>
            <input
              {...fieldProps('name')}
              ref={nameRef}
              value={name}
              onChange={(e) => { setName(e.target.value); setError(null) }}
              maxLength={40}
            />
            <button type="submit" className="home-create" data-click="create_room">Create room</button>
            {errorFor('name')}
          </form>
          <form onSubmit={handleJoin} noValidate className="home-row">
            <label htmlFor="room">Room link or ID</label>
            <input
              {...fieldProps('room')}
              ref={roomRef}
              value={room}
              onChange={(e) => { setRoom(e.target.value); setError(null) }}
              autoCapitalize="none"
              spellCheck={false}
            />
            <button type="submit" className="home-join" data-click="join_room">Join room</button>
            {errorFor('room')}
          </form>
        </section>

        <section>
          <h2>Practise alone, with the AI interviewer</h2>
          <p className="home-hint">Talk out loud while it reads what you type and draw. Needs an access code.</p>
          <nav aria-label="AI interview" className="home-solo" data-click="ai_round">
            {INTERVIEW_ROUNDS.map(({ id, label }) => <Link key={id} to={`/interview?round=${id}`}>{label}</Link>)}
          </nav>
        </section>

        <section>
          <h2>Pick a round</h2>
          <p className="home-hint">Each card opens a room with the guide, tools and timer for that round.</p>
          <RoundCards onStart={(round) => enterRoom(roundPath(generateRoomId(), round))} />
        </section>

        <section data-click="video">
          <h2>Interview Labs videos</h2>
          <VideoList videos={VIDEOS.slice(0, 3)} />
          <p className="home-more"><Link to="/videos">All {VIDEOS.length} videos</Link></p>
        </section>

        <section data-click="qbank">
          <h2>QBank</h2>
          <QBankLinks />
        </section>

        <section>
          <h2>Inside a room</h2>
          <RoomPreview />
        </section>
      </main>
    </div>
  )
}
