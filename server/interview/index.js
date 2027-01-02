// The spoken AI interview of the /interview page: one socket for each person, whose
// interview goes on when that socket is lost for a moment. See session.js for the talk itself.
const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const { accessCodeProblem } = require('../accessCode')
const ORIGINS = require('../origins')
const { reviewInterview } = require('./board')
const { KINDS, MODES, ROUNDS } = require('./prompts')
const { createInterview } = require('./session')

const INTERVIEW_PATH = '/api/interview'
const MINUTE = 60 * 1000
const MINUTES_PER_DAY = 240 // of connected time for everybody together, about $4.80
const MAX_MS = 45 * MINUTE
const REST_MS = 3 * MINUTE // without a word or a key, the paid connection closes and waits for them
const AWAY_REST_MS = MINUTE // the same when they are looking at another tab
const IDLE_MS = 15 * MINUTE // nobody is coming back
const TICK_MS = 15 * 1000
const MAX_AT_ONCE = 10
const MAX_WAITING = 40 // sockets that have not started an interview
const WAIT_MS = 10 * MINUTE
const BACK_MS = 90 * 1000 // how long an interview waits for its person to come back
const WRONG_CODE_DELAY_MS = 1000
const MAX_MESSAGE_BYTES = 64 * 1024
const FRAME_BYTES = 1024 // 32 ms of 16 kHz, 16-bit audio

const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/
// What a person may do at once, and then again each second.
const PRESSES = { burst: 8, perSecond: 0.5 } // each may open a connection or ask for a reply
const GUESSES = { burst: 20, perSecond: 0.5 } // of the access code, by everybody together
const FRAMES = { burst: 100, perSecond: 40 } // speech is 31 frames a second
const VOICES = new Set(['brass', 'pen', 'album', 'cymbal', 'blanket', 'poppy', 'garden', 'marina'])
const PATIENCE = [400, 600, 1000]

const digest = (value) => crypto.createHash('sha256').update(String(value)).digest()
const cut = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '')

function createLimit({ burst, perSecond }) {
  let left = burst
  let at = Date.now()
  return () => {
    const now = Date.now()
    left = Math.min(burst, left + ((now - at) / 1000) * perSecond)
    at = now
    if (left < 1) return false
    left -= 1
    return true
  }
}

// Kept on disk, because a restart must not hand out a fresh day of paid minutes. Counted in
// memory, so a full disk or a damaged file never stops an interview from being ended.
function createBudget(file, limitMs) {
  const today = () => new Date().toISOString().slice(0, 10)
  const logProblem = (error) => console.error('[interview] usage file:', error.code ?? error.name)
  let used = { day: today(), ms: 0 }
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (saved.day === today() && Number.isFinite(saved.ms)) used = saved
  } catch (error) {
    if (error.code !== 'ENOENT') logProblem(error)
  }
  const now = () => {
    if (used.day !== today()) used = { day: today(), ms: 0 }
    return used
  }
  return {
    left: () => limitMs - now().ms,
    spend(ms) {
      now().ms += ms
      try {
        fs.mkdirSync(path.dirname(file), { recursive: true })
        fs.writeFileSync(`${file}.new`, JSON.stringify(used))
        fs.renameSync(`${file}.new`, file)
      } catch (error) {
        logProblem(error)
      }
    },
  }
}

// It spends money, so it stays off without both MUSE_API_KEY and an AI_ACCESS_CODE that is
// hard to guess, and the key never leaves this process. Nothing that is said is logged, and it is
// only stored while the server restarts, see saveAll. onFinish only hears how long an interview
// was and how far it got.
function createInterviews({ env = process.env, dataDir, open, review = reviewInterview, onFinish = () => {}, backMs = BACK_MS, idleMs = IDLE_MS, restMs = REST_MS, awayRestMs = AWAY_REST_MS, maxAtOnce = MAX_AT_ONCE, tickMs = TICK_MS }) {
  const key = env.MUSE_API_KEY
  const off = key ? accessCodeProblem(env) : 'MUSE_API_KEY is not set'
  console.log(off ? `[interview] off: ${off}` : '[interview] on')
  const minutes = Number(env.INTERVIEW_MINUTES_PER_DAY) > 0 ? Number(env.INTERVIEW_MINUTES_PER_DAY) : MINUTES_PER_DAY
  const budget = createBudget(path.join(dataDir, 'interview-usage.json'), minutes * MINUTE)
  const allowed = (origin) => ORIGINS.includes(origin) || (env.NODE_ENV !== 'production' && LOCAL_ORIGIN.test(origin ?? ''))
  const savedFile = path.join(dataDir, 'interviews-restart.json')
  const running = new Map() // id -> interview
  let waiting = 0

  // One interview, whichever socket its person is on. One that was saved has no socket yet.
  function begin(ws, settings, saved) {
    const { round, kind, mode, question, guide, starter, notes, voice, helperVoice, patience, autoDraw } = settings
    const id = saved?.id ?? crypto.randomUUID()
    const startedAt = saved?.startedAt ?? Date.now()
    let paidUntil = Date.now()
    let paidMs = saved?.paidMs ?? 0
    let socket = ws
    let backTimer = null
    const send = (message) => socket?.readyState === 1 && socket.send(JSON.stringify(message))
    const talk = createInterview({
      key,
      round,
      kind: typeof kind === 'string' && Object.hasOwn(KINDS, kind) && KINDS[kind].round === round ? kind : undefined,
      style: typeof mode === 'string' && Object.hasOwn(MODES, mode) ? mode : undefined,
      question,
      guide: cut(guide, 5000).trim(),
      starter: cut(starter, 2000),
      startNotes: cut(notes, 2000),
      voice: VOICES.has(voice) ? voice : 'brass',
      helperVoice: VOICES.has(helperVoice) ? helperVoice : 'blanket',
      patience: PATIENCE.includes(patience) ? patience : 600,
      autoDraw: saved ? saved.talk.autoDraw : autoDraw !== false,
      saved: saved?.talk,
      send,
      review,
      ...(open && { open }),
    })

    function pay() {
      const now = Date.now()
      if (socket && !talk.resting()) { // else no voice connection is open
        budget.spend(now - paidUntil)
        paidMs += now - paidUntil
      }
      paidUntil = now
    }
    const tick = setInterval(() => {
      socket?.ping() // a quiet connection would be closed on the way
      pay()
      if (budget.left() <= 0) end('Today’s interview minutes are used up. More are available tomorrow (UTC).')
      else if (paidMs > MAX_MS) end(`The interview reached its ${MAX_MS / MINUTE} minute limit.`)
      else if (talk.idleMs() > idleMs) end('The interview ended because nothing happened for a while.')
      else if (talk.idleMs() > (talk.isAway() ? awayRestMs : restMs)) talk.rest()
    }, tickMs).unref()

    function summary() {
      const { turns, talk: helped, pauses, pad, ms } = talk.snapshot()
      const answers = turns.filter((t) => t.who === 'you' && t.text).length
      const steps = Object.entries({ answered: answers > 0, talked: answers >= 5, code: pad.trim() !== cut(starter, 2000).trim(), helper: [helped, ...pauses.map((p) => p.talk)].some((list) => list.some((t) => t.who === 'you' && t.text)) })
      return { kind: 'interview', at: startedAt, round, ms, people: 1, answers, steps: steps.filter(([, reached]) => reached).map(([step]) => step) }
    }

    function end(message = '') {
      if (!running.delete(id)) return
      pay()
      clearInterval(tick)
      clearTimeout(backTimer)
      talk.end()
      const record = summary()
      onFinish(record)
      send({ type: 'ended', message })
      const last = socket
      if (!last) return
      waitOn(last)
      if (!talk.snapshot().turns.some((t) => t.who === 'you' && t.text)) return
      talk.review()
        .catch((error) => {
          console.error('[interview] no review:', error.name)
          return { review: null, pictures: null }
        })
        .then((result) => {
          if (result.review) record.steps.push('report')
          return result
        })
        .then((result) => last.readyState === 1 && last.send(JSON.stringify({ type: 'review', ...result })))
    }

    const waitForThem = () => { backTimer = setTimeout(() => end(), backMs).unref() }

    const interview = {
      id,
      talk,
      end,
      pay,
      mayPress: createLimit(PRESSES),
      maySpeak: createLimit(FRAMES),
      // The socket went away without saying so.
      lose(from) {
        if (socket !== from) return
        pay()
        socket = null
        talk.park()
        waitForThem()
      },
      save() {
        pay()
        talk.park()
        const { round, kind, mode, question, guide, starter, notes, voice, helperVoice, patience } = settings
        return { id, startedAt, paidMs, settings: { round, kind, mode, question, guide, starter, notes, voice, helperVoice, patience }, talk: talk.save() }
      },
      join(next) {
        clearTimeout(backTimer)
        pay()
        const before = socket
        socket = next
        people.set(next, interview)
        unlocked.add(next) // the id is as secret as the code
        if (before) {
          people.delete(before)
          before.close()
          talk.park()
        }
        send({ type: 'started', id })
        talk.rejoin()
      },
    }
    running.set(id, interview)
    if (ws) {
      people.set(ws, interview)
      send({ type: 'started', id })
    } else waitForThem()
  }

  const people = new Map() // socket -> interview
  const waits = new Map() // socket -> timer

  // Sockets without an interview are closed after a while.
  function waitOn(ws) {
    people.delete(ws)
    if (ws.readyState !== 1 || waits.has(ws)) return
    waiting += 1
    waits.set(ws, setTimeout(() => ws.close(), WAIT_MS).unref())
  }
  function stopWaiting(ws) {
    if (!waits.has(ws)) return
    clearTimeout(waits.get(ws))
    waits.delete(ws)
    waiting -= 1
  }

  const fail = (ws, message, reason) => ws.readyState === 1 && ws.send(JSON.stringify({ type: 'error', message, reason }))

  const unlocked = new WeakSet() // sockets that gave the right code
  const checking = new WeakSet()
  const mayGuess = createLimit(GUESSES)
  async function unlock(ws, code) {
    if (checking.has(ws)) return
    if (!mayGuess()) return fail(ws, 'Too many codes were tried just now. Wait a few seconds, then try again.', 'wait')
    if (crypto.timingSafeEqual(digest(code), digest(env.AI_ACCESS_CODE))) {
      unlocked.add(ws)
      ws.send(JSON.stringify({ type: 'unlocked' }))
      return
    }
    checking.add(ws)
    await new Promise((resolve) => setTimeout(resolve, WRONG_CODE_DELAY_MS))
    checking.delete(ws)
    fail(ws, 'That access code is not right. Check it and try again.', 'code')
  }

  function start(ws, message) {
    if (!unlocked.has(ws)) return fail(ws, 'Enter the access code first.', 'code')
    const question = cut(message.question, 8000).trim()
    if (!Object.hasOwn(ROUNDS, message.round) || question.length < 10) return fail(ws, 'Pick a round and a question first.')
    if (running.size >= maxAtOnce) return fail(ws, 'The interviewer is busy with other people. Try again in a few minutes.')
    if (budget.left() < MINUTE) return fail(ws, 'Today’s interview minutes are used up. More are available tomorrow (UTC).')
    stopWaiting(ws)
    begin(ws, { ...message, question })
  }

  function receive(ws, data, isBinary) {
    const interview = people.get(ws)
    if (isBinary) {
      if (interview && data.length === FRAME_BYTES && interview.maySpeak()) interview.talk.hear(data)
      return
    }
    const message = JSON.parse(data)
    if (!interview) {
      if (message.type === 'unlock') unlock(ws, cut(message.code, 200))
      else if (message.type === 'start') start(ws, message)
      else if (message.type === 'back') {
        const known = running.get(message.id)
        if (known?.mayPress()) {
          stopWaiting(ws)
          known.join(ws)
        } else ws.send(JSON.stringify({ type: 'gone' }))
      }
      return
    }
    const { talk } = interview
    if (['show', 'press', 'pause', 'resume', 'reconnect'].includes(message.type) && !interview.mayPress()) {
      ws.send(JSON.stringify({ type: 'notice', text: 'That was a lot at once. Wait a few seconds, then press it again.' }))
      return
    }
    if (talk.resting()) interview.pay() // the next message may open the paid connection again
    switch (message.type) {
      case 'away': talk.setAway(message.on === true); break
      case 'pad': talk.type(message.text ?? ''); break
      case 'notes': talk.write(message.text ?? ''); break
      case 'drawing': talk.draws(message.drawing); break
      case 'dismiss': talk.dismiss(message.text); break
      case 'auto': talk.setAutoDraw(message.on === true); break
      case 'show': talk.show(cut(message.text, 400).trim()); break
      case 'press': talk.press(message.name); break
      case 'pause': talk.pause(message.name); break
      case 'resume': talk.resume(message.again === true); break
      case 'reconnect': talk.reconnect(); break
      case 'end': interview.end(); break
    }
  }

  function connect(ws, req) {
    if (!allowed(req.headers.origin)) {
      ws.close(1008, 'origin not allowed')
      return
    }
    if (off || waiting >= MAX_WAITING) {
      ws.send(JSON.stringify({ type: 'status', state: 'unavailable' }))
      ws.close()
      return
    }
    ws.on('message', (data, isBinary) => {
      try {
        if (data.length > MAX_MESSAGE_BYTES) throw new Error('too large')
        receive(ws, data, isBinary)
      } catch {
        ws.close(1003, 'bad message')
      }
    })
    ws.on('error', () => {})
    ws.on('close', () => {
      stopWaiting(ws)
      people.get(ws)?.lose(ws)
      people.delete(ws)
    })
    waitOn(ws)
    ws.send(JSON.stringify({ type: 'status', state: 'ready' }))
  }

  // The server is about to stop. The pages come back by themselves with the id of their
  // interview, and the next start finds it here. Only this account may read the file.
  function saveAll() {
    if (!running.size) return
    try {
      const saved = [...running.values()].map((interview) => interview.save())
      fs.mkdirSync(dataDir, { recursive: true })
      fs.writeFileSync(savedFile, JSON.stringify(saved), { mode: 0o600 })
    } catch (error) {
      console.error('[interview] could not be kept for the restart:', error.code ?? error.name)
      for (const interview of [...running.values()]) interview.end('The server is being updated. Start again in a minute.')
      fs.rmSync(savedFile, { force: true }) // it may be half written
    }
  }

  function restoreAll() {
    let text
    try {
      text = fs.readFileSync(savedFile, 'utf8')
      fs.rmSync(savedFile) // what was said does not stay on the disk
    } catch (error) {
      if (error.code !== 'ENOENT') console.error('[interview] saved interviews:', error.code)
      return
    }
    if (off) return
    try {
      for (const { settings, ...saved } of JSON.parse(text)) begin(null, settings, saved)
    } catch (error) {
      console.error('[interview] could not go on after the restart:', error.name) // the message may quote them
    }
  }
  restoreAll()

  return { connect, live: () => running.size, saveAll }
}

module.exports = { createInterviews, INTERVIEW_PATH }
