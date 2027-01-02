// "Watch the demo": opens a room of its own, writes and runs code, and shows the tools.
import { swarm } from '../rdx/rdx-swarm.js'
import { byText, showcase } from '../rdx/rdx-tour.js'
import { generateRoomId } from './roomId'
import { API_BASE } from './server'

const CODE = `def two_sum(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        if target - n in seen:
            return [seen[target - n], i]
        seen[n] = i

print(two_sum([2, 7, 11, 15], 9))
`

const pause = (ms) => new Promise((done) => setTimeout(done, ms))

async function until(ready, seconds) {
  for (let i = 0; i < seconds * 10 && !ready(); i++) await pause(100)
}

async function writeCode() {
  await until(() => window.monaco?.editor.getEditors()[0], 8)
  const editor = window.monaco?.editor.getEditors()[0]
  if (!editor) return
  for (let i = 1; i <= CODE.split('\n').length; i++) {
    editor.setValue(CODE.split('\n').slice(0, i).join('\n'))
    await pause(120)
  }
}

export async function watchDemo(navigate) {
  const room = generateRoomId()
  // Rooms are limited, so the one made here is always closed again.
  const close = () => navigator.sendBeacon(`${API_BASE}/end-room`, JSON.stringify({ roomId: room }))
  window.addEventListener('pagehide', close)
  try {
    // A few pointers build the homepage first.
    await swarm(['.home-head h2', '.home-head p', '.home-head button', '.home-doors > section', '.home-face', '.home-doors > section > p', '.home-acts', '.home-join'])
    await showcase([
      { say: 'MockPad is a room for practicing interviews, with a friend or with an AI.', target: '.home-doors' },
      { say: 'Pick the round you want to practice. Each card sets up the right tools.', target: '.round-cards' },
      { say: 'Let’s open a coding room.', target: '.home-create', do: () => navigate(`/room/${room}?lang=python&type=leetcode`), after: 1200 },
      { say: 'The others in the room see this name.', target: '#name', do: 'type', text: 'Demo', wait: 1200 },
      { say: 'Go in.', target: byText('button', 'Enter the room'), do: 'click', wait: 900, after: 2000 },
      { say: 'Everyone in the room types in the same editor.', target: '.monaco-editor', do: writeCode },
      { say: 'Run it.', target: byText('button', 'Run'), do: 'click', wait: 900 },
      { say: 'The output goes to everybody in the room.', target: '#bottom-panel', do: () => until(() => document.querySelector('#bottom-panel')?.textContent.includes('[0, 1]'), 10), after: 1500 },
      { say: 'The guide for this round is here, minute by minute.', target: '.activity-button[aria-label^="Guide"]', do: 'click', after: 2500 },
      { say: 'Your notes stay private until you share them.', target: '.activity-button[aria-label^="Notes"]', do: 'click', after: 1800 },
      { say: 'For design rounds there is a shared whiteboard.', target: byText('[role=tab]', 'Whiteboard'), do: 'click', after: 2500 },
      { say: 'A friend joins with this link. Nobody needs an account.', target: '.copy-link' },
      { say: 'That is the tour. Create a room of your own, or try the AI interviewer.', target: '.title-bar .brand', do: () => navigate('/') },
    ])
  } finally {
    window.removeEventListener('pagehide', close)
    navigate('/')
    close()
  }
}
