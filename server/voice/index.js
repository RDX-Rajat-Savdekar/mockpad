const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const { accessCodeProblem } = require('../accessCode')
const ORIGINS = require('../origins')
const { saveFile } = require('../saveFile')
const { createRealtimeCall } = require('./realtime')

const VOICE_PATH = '/api/voice'
const SESSION_MINUTES = 20
const SESSIONS_PER_DAY = 10
const MAX_AT_ONCE = 2
const MAX_WAITING = 20 // sockets that have not started an interview
const WAIT_MS = 10 * 60 * 1000
const WRONG_CODE_DELAY_MS = 1000
const MAX_MESSAGE_BYTES = 256 * 1024

const DEV_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173', 'http://127.0.0.1:4173']

const digest = (text) => crypto.createHash('sha256').update(String(text)).digest()

// Kept on disk, because a restart must not hand out a fresh day of paid sessions.
function createDailyLimit(file, limit) {
  return {
    take() {
      const day = new Date().toISOString().slice(0, 10)
      let used = { day, count: 0 }
      try {
        const saved = JSON.parse(fs.readFileSync(file, 'utf8'))
        if (saved.day === day) used = saved
      } catch (error) {
        // It may have been a full day. Saved, so that only this day is refused and not every one.
        if (error.code !== 'ENOENT') used = { day, count: limit }
        if (error instanceof SyntaxError) saveFile(file, JSON.stringify(used))
      }
      if (used.count >= limit) return false
      saveFile(file, JSON.stringify({ day, count: used.count + 1 }))
      return true
    },
  }
}

// The hosted voice interviewer. It spends money, so it stays off without both
// OPENAI_API_KEY and an AI_ACCESS_CODE that is hard to guess, and the key never leaves this process.
function createVoice({ env = process.env, dataDir, sessionMs = SESSION_MINUTES * 60 * 1000, url, silenceMs }) {
  const key = env.OPENAI_API_KEY
  const accessCode = env.AI_ACCESS_CODE
  const off = key ? accessCodeProblem(env) : 'OPENAI_API_KEY is not set'
  console.log(off ? `[voice] off: ${off}` : '[voice] on')
  const daily = createDailyLimit(path.join(dataDir, 'voice-sessions.json'), SESSIONS_PER_DAY)
  const origins = env.NODE_ENV === 'production' ? ORIGINS : [...ORIGINS, ...DEV_ORIGINS]
  let waiting = 0
  let live = 0

  function connect(ws, req) {
    if (!origins.includes(req.headers.origin)) {
      ws.close(1008, 'origin not allowed')
      return
    }
    const send = (message) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(message))
    if (off || waiting >= MAX_WAITING) {
      send({ type: 'status', state: 'unavailable' })
      ws.close()
      return
    }

    let call = null
    let checking = false
    let timer = null

    function wait() {
      waiting += 1
      timer = setTimeout(() => ws.close(), WAIT_MS)
    }

    function finish(type, message) {
      if (!call) return
      clearTimeout(timer)
      call.close()
      call = null
      live -= 1
      if (message) send({ type, message })
      if (ws.readyState === ws.OPEN) wait()
    }

    async function start(message) {
      if (checking) return
      if (!crypto.timingSafeEqual(digest(message.code), digest(accessCode))) {
        checking = true
        await new Promise((resolve) => setTimeout(resolve, WRONG_CODE_DELAY_MS))
        checking = false
        send({ type: 'error', reason: 'code', message: 'That access code is not right. Check it and try again.' })
        return
      }
      if (live >= MAX_AT_ONCE) {
        send({ type: 'error', message: 'The interviewer is busy with other people. Try again in a few minutes.' })
        return
      }
      if (!daily.take()) {
        send({ type: 'error', message: 'Today’s voice interviews are used up. More are available tomorrow (UTC).' })
        return
      }
      clearTimeout(timer)
      waiting -= 1
      live += 1
      timer = setTimeout(
        () => finish('ended', `The interview reached its ${Math.round(sessionMs / 60000)} minute limit.`),
        sessionMs,
      )
      call = createRealtimeCall({ key, url, send, silenceMs, onEnd: (reason) => finish('error', reason) })
      call.update(message.room)
    }

    function receive(data, isBinary) {
      if (isBinary) {
        call?.hear(data)
        return
      }
      const message = JSON.parse(data)
      if (message.type === 'start' && !call) {
        start(message).catch((error) => {
          console.error('[voice] could not start:', error.code ?? error.name)
          send({ type: 'error', message: 'The interviewer could not start. Try again later.' })
        })
      } else if (!call) return
      else if (message.type === 'end') finish()
      else if (message.type === 'room') call.update(message.room)
      else if (message.type === 'active') call.active()
      else if (message.type === 'mute') call.mute(Boolean(message.on))
      else if (message.type === 'repeat' || message.type === 'hint') call.ask(message.type)
    }

    ws.on('message', (data, isBinary) => {
      try {
        if (data.length > MAX_MESSAGE_BYTES) throw new Error('too large')
        receive(data, isBinary)
      } catch {
        ws.close(1003, 'bad message')
      }
    })
    ws.on('error', () => {})
    ws.on('close', () => {
      if (call) finish()
      else {
        waiting -= 1
        clearTimeout(timer)
      }
    })

    wait()
    send({ type: 'status', state: 'ready' })
  }

  return { connect }
}

module.exports = { createVoice, VOICE_PATH }
