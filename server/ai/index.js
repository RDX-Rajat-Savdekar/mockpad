// The assistant for AI coding rounds. Off unless AI_PROVIDER is set (see README).
//
//   GET  /ai/status?room=ID  → { available, label, needsCode }
//   POST /ai/unlock          { room, code } → 204 or 401
//   POST /ai/ask             → lines of JSON: { text } …, then { done, cut } or { error }
//
// Prompts, replies, codes and keys are never logged.
const { createHash, timingSafeEqual } = require('crypto')
const { accessCodeProblem } = require('../accessCode')
const { createClaudeCli } = require('./claudeCli')
const { AiError } = require('./errors')
const { createLimits } = require('./limits')
const { createMuse, createOpenAi } = require('./openai')
const { buildPrompt } = require('./prompt')

const PROVIDERS = { muse: createMuse, openai: createOpenAi, 'claude-cli': createClaudeCli }
const UNLOCKED_FOR_MS = 90 * 60 * 1000 // as long as a room can live
const MAX_UNLOCKED = 100
const MAX_BODY_BYTES = 400 * 1024
const MAX_READING = 10 // requests being received, so unfinished ones cannot fill the memory
const READ_LIMIT_MS = 15_000
const MAX_REPLY_CHARS = 16_000
const MAX_AT_ONCE = 4
const ANSWER_LIMIT_MS = 90_000
const SILENCE_LIMIT_MS = 30_000

const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

const sha256 = (value) => createHash('sha256').update(value).digest()

function chooseProvider(env) {
  if (!env.AI_PROVIDER) return { off: 'AI_PROVIDER is not set' }
  if (!Object.hasOwn(PROVIDERS, env.AI_PROVIDER)) return { off: 'AI_PROVIDER is not one of muse, openai, claude-cli' }
  const provider = PROVIDERS[env.AI_PROVIDER](env)
  if (provider.off || !provider.paid) return provider
  const problem = accessCodeProblem(env)
  if (problem) return { off: problem }
  if (env.NODE_ENV === 'production' && !env.AI_ALLOWED_ORIGINS) return { off: 'AI_ALLOWED_ORIGINS is not set' }
  return provider
}

let reading = 0

async function readJson(req) {
  if (reading >= MAX_READING) throw new AiError('The assistant is busy. Try again in a moment.')
  reading += 1
  const timer = setTimeout(() => req.destroy(), READ_LIMIT_MS)
  try {
    return await receiveJson(req)
  } finally {
    clearTimeout(timer)
    reading -= 1
  }
}

function receiveJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new AiError('That is too much to send to the assistant.'))
        req.destroy()
      } else chunks.push(chunk)
    })
    req.on('error', reject)
    req.on('close', () => reject(new AiError('The request was cut off.'))) // no effect once it was read
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))) } catch { reject(new AiError('The request was not readable.')) }
    })
  })
}

// `isRoomOpen(room)` tells whether anyone is connected to it.
function createAi({ env, isRoomOpen, usageFile }) {
  const provider = chooseProvider(env)
  console.log(provider.off ? `[ai] off: ${provider.off}` : `[ai] on: ${env.AI_PROVIDER}`)

  const allowedOrigins = (env.AI_ALLOWED_ORIGINS ?? '').split(',').map((origin) => origin.trim()).filter(Boolean)
  const positive = (value, fallback) => (Number(value) > 0 ? Math.floor(Number(value)) : fallback)
  const maxTokens = positive(env.AI_MAX_OUTPUT_TOKENS, 3000)
  const limits = provider.off ? null : createLimits({
    perPerson: positive(env.AI_LIMIT_PERSON_HOUR, 30),
    perRoom: positive(env.AI_LIMIT_ROOM_HOUR, 50),
    perDay: positive(env.AI_LIMIT_DAY, 200),
    file: usageFile,
  })
  const codeHash = provider.paid ? sha256(env.AI_ACCESS_CODE) : null
  const unlocked = new Map() // room -> when it locks again
  const asking = new Map() // person → what stops their answer

  const isUnlocked = (room) => !provider.paid || unlocked.get(room) > Date.now()

  function originAllowed(origin) {
    if (allowedOrigins.length) return allowedOrigins.includes(origin)
    return env.NODE_ENV !== 'production' && LOCAL_ORIGIN.test(origin ?? '')
  }

  // A tunnel or proxy on this computer also connects from here, but says who it is for.
  const isLocal = (req) => LOOPBACK.has(req.socket.remoteAddress) && !req.headers['x-forwarded-for']

  function reply(res, status, body) {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(body && JSON.stringify(body))
  }

  async function unlock(req, res) {
    const { room, code } = await readJson(req) ?? {}
    if (typeof room !== 'string' || typeof code !== 'string') return reply(res, 400, { error: 'The request was not readable.' })
    if (!provider.paid) return reply(res, 204)
    // Hashes are the same length, so the comparison takes the same time for any code.
    if (!timingSafeEqual(sha256(code), codeHash)) return reply(res, 401, { error: 'That access code is not right.' })
    if (!isRoomOpen(room)) return reply(res, 404, { error: 'That room is not open.' })
    for (const [name, until] of unlocked) if (until < Date.now()) unlocked.delete(name)
    if (unlocked.size >= MAX_UNLOCKED) unlocked.delete(unlocked.keys().next().value)
    unlocked.set(room, Date.now() + UNLOCKED_FOR_MS)
    return reply(res, 204)
  }

  async function ask(req, res) {
    const body = await readJson(req)
    const { room, person } = body ?? {}
    const prompt = buildPrompt(body)
    if (!prompt || typeof room !== 'string' || typeof person !== 'string' || person.length > 100) {
      return reply(res, 400, { error: 'The question was empty or too long.' })
    }
    if (!isRoomOpen(room)) return reply(res, 404, { error: 'That room is not open.' })
    if (!isUnlocked(room)) return reply(res, 401, { error: 'The assistant is locked. The interviewer can unlock it with the access code.' })

    const personKey = `${room} ${person}`
    if (!asking.has(personKey) && asking.size >= MAX_AT_ONCE) return reply(res, 429, { error: 'The assistant is busy. Try again in a moment.' })
    try {
      limits.take(room, person)
    } catch (err) {
      return reply(res, 429, { error: err.message })
    }

    // One answer at a time each. After Stop, the next question can arrive before this
    // server has noticed, so a new question ends the old answer instead of being refused.
    const stop = new AbortController()
    asking.get(personKey)?.abort()
    asking.set(personKey, stop)
    const stopped = new Promise((_, reject) => { stop.signal.addEventListener('abort', () => reject(stop.signal.reason)) })
    stopped.catch(() => {})
    let tooSlow = false
    const giveUp = () => { tooSlow = true; stop.abort() }
    const deadline = setTimeout(giveUp, ANSWER_LIMIT_MS)
    let silence = setTimeout(giveUp, SILENCE_LIMIT_MS)
    res.on('close', () => stop.abort()) // the person pressed Stop or left

    res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' })
    const write = (line) => res.write(`${JSON.stringify(line)}\n`)
    const answer = provider.ask({
      ...prompt,
      maxTokens,
      personHash: sha256(person).toString('hex'),
      signal: stop.signal,
    })
    try {
      let left = MAX_REPLY_CHARS
      let cut
      for (;;) {
        const next = answer.next()
        next.catch(() => {})
        // A provider can take a moment to stop, and the person may already ask again.
        const { value, done } = await Promise.race([next, stopped])
        if (done) { cut = value; break }
        clearTimeout(silence)
        silence = setTimeout(giveUp, SILENCE_LIMIT_MS)
        write({ text: value.slice(0, left) })
        left -= value.length
        if (left <= 0) { cut = true; break }
      }
      write({ done: true, cut: Boolean(cut) })
    } catch (err) {
      // Anything unexpected is named by type only: its message could quote the prompt.
      if (!(err instanceof AiError) && !stop.signal.aborted) console.error(`[ai] ${err.name}`)
      if (tooSlow) write({ error: 'The assistant took too long. Try again.' })
      else write({ error: err instanceof AiError ? err.message : 'The assistant is not available right now. Try again in a minute.' })
    } finally {
      clearTimeout(deadline)
      clearTimeout(silence)
      stop.abort() // also ends an answer that was cut short here
      answer.return().catch(() => {})
      if (asking.get(personKey) === stop) asking.delete(personKey)
      res.end()
    }
  }

  const refuse = (res, err) => {
    if (res.headersSent) return res.end()
    return reply(res, 400, { error: err instanceof AiError ? err.message : 'Something went wrong.' })
  }

  // Answers requests under /ai/ and returns true, or returns false for any other.
  function handle(req, res) {
    const [path, query] = req.url.split('?')
    if (!path.startsWith('/ai/')) return false

    // Nothing here to protect, and a refusal would look like a broken server to the page.
    if (provider.off) {
      if (req.method === 'OPTIONS') reply(res, 204)
      else if (req.method === 'GET' && path === '/ai/status') reply(res, 200, { available: false })
      else reply(res, 503, { error: 'No assistant is set up on this server.' })
      return true
    }

    const { origin } = req.headers
    res.removeHeader('Access-Control-Allow-Origin')
    res.setHeader('Vary', 'Origin')
    if (!originAllowed(origin)) { reply(res, 403, { error: 'This site may not use the assistant.' }); return true }
    res.setHeader('Access-Control-Allow-Origin', origin)

    const available = !provider.localOnly || isLocal(req)
    const route = `${req.method} ${path}`
    if (req.method === 'OPTIONS') reply(res, 204)
    else if (route === 'GET /ai/status') {
      reply(res, 200, available
        ? { available, label: provider.label, needsCode: !isUnlocked(new URLSearchParams(query).get('room')) }
        : { available })
    } else if (route !== 'POST /ai/unlock' && route !== 'POST /ai/ask') reply(res, 404)
    else if (!available) reply(res, 503, { error: 'No assistant is set up on this server.' })
    else (path === '/ai/ask' ? ask : unlock)(req, res).catch((err) => refuse(res, err))
    return true
  }

  return { handle, forgetRoom: (room) => unlocked.delete(room) }
}

module.exports = { createAi }
