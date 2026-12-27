import { useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import QBankLinks from '../components/QBankLinks'
import RoomPreview from '../components/RoomPreview'
import { generateRoomId, setUsername, getUsername } from '../utils/roomId'
import { parseRoomInput } from '../utils/roomLink'
import '../styles/home.css'

export default function Home() {
  const navigate = useNavigate()
  const notice = useLocation().state?.notice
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
      <header className="home-bar"><h1>MockPad</h1></header>

      <main className="home-main">
        {notice && <p role="status" className="home-notice">{notice}</p>}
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
            <button type="submit" className="home-create">Create room</button>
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
            <button type="submit" className="home-join">Join room</button>
            {errorFor('room')}
          </form>
        </section>

        <section>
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
