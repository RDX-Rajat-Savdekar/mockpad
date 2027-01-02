import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import PageBar from '../components/PageBar'
import QBankLinks from '../components/QBankLinks'
import RoundCards from '../components/RoundCards'
import VideoList from '../components/VideoList'
import { INTERVIEW_ROUNDS } from '../data/interview/questions'
import { roundPath } from '../data/rounds/list'
import { QBANK } from '../data/qbankSite'
import { VIDEOS } from '../data/videos'
import { watchDemo } from '../utils/demo'
import { generateRoomId } from '../utils/roomId'
import { parseRoomInput } from '../utils/roomLink'
import '../styles/home.css'

export default function Home() {
  const navigate = useNavigate()
  const { notice, savedCopy, unsaved } = useLocation().state ?? {}
  const [room, setRoom] = useState('')
  const [error, setError] = useState('')
  const roomRef = useRef(null)

  function fail(message) {
    setError(message)
    roomRef.current.focus()
  }

  function handleJoin(e) {
    e.preventDefault()
    if (!room.trim()) {
      fail('Paste a room link or ID first.')
      return
    }
    const path = parseRoomInput(room)
    if (!path) {
      fail('That is not a room link or ID. Use Copy link in the room, then paste it here.')
      return
    }
    navigate(path)
  }

  // Loaded only when a copy could not be kept, which is rare.
  async function downloadCopy() {
    const [{ sessionMarkdown }, { downloadText }] = await Promise.all([import('../utils/sessions'), import('../utils/download')])
    downloadText(sessionMarkdown(unsaved), 'mockpad-session.md', 'text/markdown')
  }

  return (
    <div className="home home-front">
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
        <section className="home-head">
          <h2>Mock interviews with an AI or a friend</h2>
          <p>Talk out loud, write code or draw, and get feedback you can use. Free, and nothing to install.</p>
          <button type="button" className="rdx-button rdx-button-main home-demo" onClick={() => watchDemo(navigate)}>Watch the demo</button>
        </section>

        <div className="home-doors">
          <section>
            <div className="home-face">
              <img src="/assistant-avatar.jpg" alt="" />
              <h3>With the AI interviewer</h3>
            </div>
            <p>It asks out loud, reads your code and drawings, and writes you a review.</p>
            <p className="home-code"><Link to="/interview" data-click="access_code">Needs an access code from Rajat</Link></p>
            <nav aria-label="AI interview" className="home-acts" data-click="ai_round">
              {INTERVIEW_ROUNDS.map(({ id, label }) => <Link key={id} to={`/interview?round=${id}`}>{label}</Link>)}
            </nav>
          </section>
          <section>
            <div className="home-face">
              <span className="home-people" aria-hidden="true"><i /><i /></span>
              <h3>With a friend</h3>
            </div>
            <p>One link gives you both the same editor, whiteboard, questions and timer.</p>
            <div className="home-acts">
              <button type="button" className="home-create" data-click="create_room" onClick={() => navigate(`/room/${generateRoomId()}?lang=python&type=leetcode`)}>Create a room</button>
            </div>
            <form onSubmit={handleJoin} noValidate className="home-join">
              <input
                ref={roomRef}
                aria-label="Room link or ID"
                placeholder="Got a link? Paste it here"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'room-error' : undefined}
                value={room}
                onChange={(e) => { setRoom(e.target.value); setError('') }}
              />
              <button type="submit" data-click="join_room">Join</button>
              {error && <p id="room-error" role="alert" className="home-error">{error}</p>}
            </form>
          </section>
        </div>

        <section>
          <h2>Pick a round</h2>
          <p className="home-hint">Each card opens a room with the guide, tools and timer for that round.</p>
          <RoundCards onStart={(round) => navigate(roundPath(generateRoomId(), round))} />
        </section>

        <section data-click="qbank">
          <h2>Question bank</h2>
          <QBankLinks />
        </section>

        <section data-click="video">
          <h2>Videos</h2>
          <VideoList videos={VIDEOS.slice(0, 3)} />
        </section>

        <nav aria-label="More" className="home-also">
          <a href={QBANK} data-click="qbank">Question bank<span>Questions by company and type</span></a>
          <Link to="/stories">My stories<span>Prepare your behavioral answers</span></Link>
          <Link to="/history">Past sessions<span>Your code, notes and reports</span></Link>
          <Link to="/videos">All videos<span>Real interviews, explained</span></Link>
        </nav>
      </main>
    </div>
  )
}
