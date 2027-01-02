const { test, beforeEach, afterEach } = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const WebSocket = require('ws')
const { createVoice } = require('../voice')
const { createUpsampler } = require('../voice/realtime')

// Stands in for OpenAI. Nothing here talks to the real service.
const ENV = { OPENAI_API_KEY: 'fake-key-for-tests', AI_ACCESS_CODE: 'open-sesame-for-tests' }
const ORIGIN = 'https://mockpad-kappa.vercel.app'
const ROOM = { code: 'x = 1', language: 'python', interviewType: 'leetcode', question: 'Two Sum' }
const SECOND_OF_AUDIO = Buffer.alloc(48000).toString('base64')

let openai, site, dataDir, sessions, clients

const listen = () => new Promise((resolve) => {
  const wss = new WebSocket.Server({ port: 0, host: '127.0.0.1' }, () => resolve(wss))
})
const address = (wss) => `ws://127.0.0.1:${wss.address().port}`

function inbox(ws) {
  const messages = []
  const waiters = []
  ws.on('message', (data) => {
    messages.push(JSON.parse(data))
    waiters.splice(0).forEach((check) => check())
  })
  // The first unread message that matches; anything before it stays readable in `messages`.
  let read = 0
  return {
    messages,
    next(match) {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`no such message in ${JSON.stringify(messages.map((m) => m.type))}`)), 3000)
        function check() {
          const i = messages.findIndex((m, n) => n >= read && match(m))
          if (i < 0) return waiters.push(check)
          read = i + 1
          clearTimeout(timer)
          resolve(messages[i])
        }
        check()
      })
    },
  }
}
const type = (name) => (m) => m.type === name

beforeEach(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mockpad-voice-'))
  sessions = []
  clients = []
  openai = await listen()
  openai.on('connection', (ws, req) => sessions.push({ ws, headers: req.headers, ...inbox(ws), emit: (e) => ws.send(JSON.stringify(e)) }))
})
afterEach(() => {
  clients.forEach((ws) => ws.terminate())
  for (const wss of [openai, site]) {
    wss?.clients.forEach((ws) => ws.terminate())
    wss?.close()
  }
})

async function open(options = {}, origin = ORIGIN) {
  if (!site || options.fresh !== false) {
    site?.close()
    site = await listen()
    const voice = createVoice({ env: ENV, dataDir, url: address(openai), ...options })
    site.on('connection', voice.connect)
  }
  const ws = new WebSocket(address(site), { origin })
  clients.push(ws)
  const client = { ws, ...inbox(ws), say: (m) => ws.send(JSON.stringify(m)) }
  client.closed = new Promise((resolve) => ws.on('close', resolve))
  await new Promise((resolve) => ws.on('open', resolve))
  return client
}

async function begin(options) {
  const client = await open(options)
  await client.next((m) => m.state === 'ready')
  client.say({ type: 'start', code: ENV.AI_ACCESS_CODE, room: ROOM })
  return client
}

// OpenAI's side of a new call, up to the request for the greeting.
async function answer() {
  while (!sessions.at(-1)) await new Promise((r) => setTimeout(r, 5))
  const session = sessions.at(-1)
  await session.next(type('session.update'))
  session.emit({ type: 'session.updated' })
  await session.next(type('response.create'))
  return session
}
async function start(options) {
  const client = await begin(options)
  return { client, session: await answer() }
}
const typed = (item) => JSON.parse(item.item.content[0].text)

for (const missing of ['OPENAI_API_KEY', 'AI_ACCESS_CODE']) {
  test(`voice is unavailable without ${missing}`, async () => {
    const client = await open({ env: { ...ENV, [missing]: undefined } })
    await client.next((m) => m.state === 'unavailable')
    await client.closed
    assert.strictEqual(sessions.length, 0)
  })
}

test('other origins are refused, and local ones too in production', async () => {
  for (const origin of ['https://evil.example', null, 'https://mockpad-kappa.vercel.app.evil.example']) {
    assert.strictEqual(await (await open({}, origin)).closed, 1008)
  }
  const local = await open({ env: { ...ENV, NODE_ENV: 'production' } }, 'http://localhost:5173')
  assert.strictEqual(await local.closed, 1008)
})

test('a missing or wrong access code reaches nothing', async () => {
  const client = await open()
  for (const code of [undefined, '', 'open-sesam', { length: 11 }]) {
    client.say({ type: 'start', code, room: ROOM })
    assert.strictEqual((await client.next(type('error'))).reason, 'code')
  }
  assert.strictEqual(sessions.length, 0)
  assert.deepStrictEqual(fs.readdirSync(dataDir), [])
})

test('the browser never receives the key', async () => {
  const { client, session } = await start()
  assert.strictEqual(session.headers.authorization, `Bearer ${ENV.OPENAI_API_KEY}`)
  session.emit({ type: 'response.output_audio.delta', item_id: 'a', delta: SECOND_OF_AUDIO })
  await client.next(type('say'))
  assert.ok(!JSON.stringify(client.messages).includes(ENV.OPENAI_API_KEY))
})

test('the greeting carries the room, and later replies only what changed', async () => {
  const { client, session } = await start()
  assert.deepStrictEqual(typed(session.messages.find(type('conversation.item.create'))).room, ROOM)
  session.emit({ type: 'response.done', response: { status: 'completed' } })
  await client.next((m) => m.state === 'listening')

  client.say({ type: 'room', room: { ...ROOM, code: 'x = 2' } })
  client.ws.send(Buffer.alloc(1024))
  const { audio } = await session.next(type('input_audio_buffer.append'))
  assert.strictEqual(Buffer.from(audio, 'base64').length, 1536)

  session.emit({ type: 'input_audio_buffer.speech_started', item_id: 'u1' })
  session.emit({ type: 'input_audio_buffer.speech_stopped', item_id: 'u1' })
  session.emit({ type: 'input_audio_buffer.committed', item_id: 'u1' })
  assert.deepStrictEqual(typed(await session.next(type('conversation.item.create'))), { room: { code: 'x = 2' } })
  await session.next(type('response.create'))
  session.emit({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'u1', transcript: 'I changed it.' })
  assert.deepStrictEqual(await client.next((m) => m.text === 'I changed it.'), { type: 'heard', id: 'u1', text: 'I changed it.' })
})

test('talking over a reply stops it, reports what was heard, and drops the rest', async () => {
  const { client, session } = await start()
  session.emit({ type: 'response.output_audio_transcript.delta', item_id: 'a1', delta: 'Hello there' })
  session.emit({ type: 'response.output_audio.delta', item_id: 'a1', delta: SECOND_OF_AUDIO })
  assert.strictEqual((await client.next(type('say'))).text, 'Hello there')
  session.emit({ type: 'input_audio_buffer.speech_started', item_id: 'u1' })
  await client.next(type('interrupt'))
  const cut = await session.next(type('conversation.item.truncate'))
  assert.strictEqual(cut.item_id, 'a1')
  assert.ok(cut.audio_end_ms >= 0 && cut.audio_end_ms < 1000)

  session.emit({ type: 'response.output_audio.delta', item_id: 'a1', delta: SECOND_OF_AUDIO })
  session.emit({ type: 'response.done', response: { status: 'cancelled' } })
  await client.next((m) => m.state === 'listening')
  assert.strictEqual(client.messages.filter(type('say')).length, 1)
})

test('a hint during a reply cancels it and waits for the old one to finish', async () => {
  const { client, session } = await start()
  client.say({ type: 'hint' })
  await session.next(type('response.cancel'))
  assert.strictEqual(typed(await session.next(type('conversation.item.create'))).hint_number, 1)
  assert.strictEqual(session.messages.filter(type('response.create')).length, 1)
  session.emit({ type: 'response.done', response: { status: 'cancelled' } })
  await session.next(type('response.create'))
})

test('breaks a silence once', async () => {
  const { session } = await start({ silenceMs: 60 })
  session.emit({ type: 'response.done', response: { status: 'completed' } })
  await session.next(type('response.create'))
  session.emit({ type: 'response.done', response: { status: 'completed' } })
  await new Promise((r) => setTimeout(r, 300))
  assert.strictEqual(session.messages.filter(type('response.create')).length, 2)
})

test('an interview ends at the time limit, on both sides', async () => {
  const { client, session } = await start({ sessionMs: 150 })
  const upstreamClosed = new Promise((resolve) => session.ws.on('close', resolve))
  assert.match((await client.next(type('ended'))).message, /limit/)
  await upstreamClosed
})

test('leaving the page closes the paid connection', async () => {
  const { client, session } = await start()
  const upstreamClosed = new Promise((resolve) => session.ws.on('close', resolve))
  client.ws.close()
  await upstreamClosed
})

test('the daily limit holds across a restart', async () => {
  for (let i = 0; i < 10; i++) {
    const { client } = await start()
    client.say({ type: 'end' })
    client.ws.close()
    sessions = []
  }
  const client = await begin()
  assert.match((await client.next(type('error'))).message, /used up/)
  assert.strictEqual(sessions.length, 0)
})

test('a damaged count of interviews costs one day, not every day after it', async (t) => {
  fs.writeFileSync(path.join(dataDir, 'voice-sessions.json'), '')
  const client = await begin()
  assert.match((await client.next(type('error'))).message, /used up/)
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 24 * 60 * 60 * 1000 }) // tomorrow
  client.say({ type: 'start', code: ENV.AI_ACCESS_CODE, room: ROOM })
  await answer()
})

test('only two interviews run at once', async () => {
  const one = await start()
  sessions = []
  const two = await start({ fresh: false })
  const three = await begin({ fresh: false })
  assert.match((await three.next(type('error'))).message, /busy/)
  one.client.say({ type: 'end' })
  await new Promise((resolve) => one.session.ws.on('close', resolve))
  three.say({ type: 'start', code: ENV.AI_ACCESS_CODE, room: ROOM })
  sessions = []
  await answer()
  two.client.ws.close()
})

test('a refused connection and a failed reply are both said plainly', async () => {
  const refused = await begin({ url: 'ws://127.0.0.1:1' })
  assert.match((await refused.next(type('error'))).message, /lost/)

  const { client, session } = await start()
  session.emit({ type: 'response.done', response: { status: 'failed', status_details: { error: { code: 'insufficient_quota' } } } })
  assert.match((await client.next(type('error'))).message, /could not answer/)
})

test('malformed messages close the socket and nothing else', async () => {
  for (const bad of ['not json', 'null', JSON.stringify({ type: 'start', code: 'x', pad: 'y'.repeat(300 * 1024) })]) {
    const client = await open()
    client.ws.send(bad)
    assert.strictEqual(await client.closed, 1003)
  }
})

test('upsampling keeps the pitch and joins frames smoothly', () => {
  const upsample = createUpsampler()
  const wave = (i, rate) => Math.sin((2 * Math.PI * 440 * i) / rate) * 10000
  const frames = [0, 1, 2].map((f) => {
    const pcm = Buffer.alloc(1024)
    for (let i = 0; i < 512; i++) pcm.writeInt16LE(Math.round(wave(f * 512 + i, 16000)), i * 2)
    return upsample(pcm)
  })
  const out = Buffer.concat(frames)
  for (let i = 1; i < out.length / 2; i++) {
    assert.ok(Math.abs(out.readInt16LE(i * 2) - wave(i - 0.5, 24000)) < 400, `sample ${i}`)
  }
})
