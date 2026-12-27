const fs = require('fs')
const path = require('path')
const { AiError } = require('./errors')

const HOUR = 60 * 60 * 1000

const today = () => new Date().toISOString().slice(0, 10)

// Counts questions per person and per room over the last hour, and all questions per
// day. The day's count is kept on disk, because a restart must not reset the budget.
function createLimits({ perPerson, perRoom, perDay, file }) {
  const recent = new Map() // key -> times
  let day = { date: today(), count: 0 }
  try {
    day = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (err) {
    // An unreadable count may have been a full one.
    if (err.code !== 'ENOENT') day = { date: today(), count: perDay }
  }

  function timesFor(key) {
    const times = (recent.get(key) ?? []).filter((t) => Date.now() - t < HOUR)
    if (times.length) recent.set(key, times)
    else recent.delete(key)
    return times
  }

  function check(key, limit, who) {
    const times = timesFor(key)
    if (times.length < limit) return
    const minutes = Math.max(1, Math.ceil((times[0] + HOUR - Date.now()) / 60_000))
    throw new AiError(`${who} asked ${limit} questions in the last hour, which is the limit. Try again in ${minutes} min.`)
  }

  // Throws an AiError if a limit is reached, otherwise counts one question.
  function take(room, person) {
    for (const key of recent.keys()) timesFor(key)
    if (day.date !== today()) day = { date: today(), count: 0 }
    if (day.count >= perDay) throw new AiError('The assistant has reached its limit for today. The rest of the round still works.')
    check(`person ${room} ${person}`, perPerson, 'You have')
    check(`room ${room}`, perRoom, 'This room has')

    day.count++
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.writeFileSync(file, JSON.stringify(day))
    } catch {
      console.error('[ai] could not save the daily count, so questions are refused')
      throw new AiError('The assistant is not available right now.')
    }
    for (const key of [`person ${room} ${person}`, `room ${room}`]) {
      recent.set(key, [...(recent.get(key) ?? []), Date.now()])
    }
  }

  return { take }
}

module.exports = { createLimits }
