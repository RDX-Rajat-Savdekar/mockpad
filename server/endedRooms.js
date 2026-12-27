const fs = require('fs')
const path = require('path')

const MAX_ROOMS = 2000
const KEEP_MS = 24 * 60 * 60 * 1000 // long enough for a tab left open overnight

// Remembers when rooms were ended, also across a restart. Someone who was in a room before
// it ended still holds its contents, and would put them back by reconnecting.
function createEndedRooms(file) {
  let ended = new Map() // room name -> time, oldest first
  try {
    const recent = JSON.parse(fs.readFileSync(file, 'utf8')).filter(([, at]) => Date.now() - at < KEEP_MS)
    ended = new Map(recent)
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('[ended] could not read the list of ended rooms:', err.name)
  }

  return {
    add(room) {
      for (const [name, at] of ended) if (Date.now() - at >= KEEP_MS) ended.delete(name)
      ended.delete(room)
      ended.set(room, Date.now())
      if (ended.size > MAX_ROOMS) ended.delete(ended.keys().next().value)
      try {
        fs.mkdirSync(path.dirname(file), { recursive: true })
        fs.writeFileSync(file, JSON.stringify([...ended]))
      } catch (err) {
        console.error('[ended] could not save the list of ended rooms:', err.code)
      }
    },
    // `joinedMsAgo` is how long ago someone joined, by their own clock.
    includes: (room, joinedMsAgo) => Date.now() - Number(joinedMsAgo || NaN) < ended.get(room),
  }
}

module.exports = { createEndedRooms }
