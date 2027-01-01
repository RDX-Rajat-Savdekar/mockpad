import { useState } from 'react'
import { savedName, setUsername } from '../utils/roomId'
import Page from './Page'

/** Asked before the first room in a tab, also of people who open a room link directly. */
export default function NameGate({ onDone }) {
  const [name, setName] = useState(savedName)

  function handleSubmit(e) {
    e.preventDefault()
    setUsername(name)
    onDone()
  }

  return (
    <Page title="What should we call you?">
      <form className="home-name" onSubmit={handleSubmit}>
        <label htmlFor="name">The others in the room see this name. Leave it empty and we make one up.</label>
        <div>
          <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="nickname" placeholder="Your name" autoFocus />
          <button type="submit" className="home-create">Enter the room</button>
        </div>
      </form>
    </Page>
  )
}
