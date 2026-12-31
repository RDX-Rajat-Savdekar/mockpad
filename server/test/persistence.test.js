const { test, beforeEach, afterEach } = require('node:test')
const assert = require('node:assert')
const { fork } = require('child_process')
const { once } = require('events')
const fs = require('fs')
const os = require('os')
const path = require('path')
const WebSocket = require('ws')
const Y = require('yjs')
const { WebsocketProvider } = require('y-websocket')

const PORT = 12346
const BASE = `http://localhost:${PORT}`
const admin = { headers: { 'x-passkey': 'asdf' } }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let cwd
let server

async function startServer(env = {}) {
  server = fork(path.join(__dirname, '../index.js'), {
    cwd, silent: true, env: { ...process.env, PORT, ADMIN_PASSKEY: 'asdf', ...env },
  })
  for (let i = 0; i < 50; i++) {
    try { await fetch(`${BASE}/health`); return } catch { await wait(100) }
  }
  throw new Error('server did not start')
}

async function stopServer() {
  const exited = once(server, 'exit')
  server.kill()
  await exited
}

function join(room) {
  return new Promise((resolve) => {
    const doc = new Y.Doc()
    const provider = new WebsocketProvider(`ws://localhost:${PORT}`, room, doc, {
      WebSocketPolyfill: WebSocket, disableBc: true,
    })
    provider.on('sync', (synced) => synced && resolve({ doc, provider }))
  })
}

// Room.jsx writes roles as soon as it syncs, then the user types.
async function writeLikeTheApp(room) {
  const { doc, provider } = await join(room)
  doc.getMap('shared').set('roles', { a: 'interviewer' })
  doc.getText('monaco').insert(0, 'def solve(): pass')
  await wait(200)
  provider.destroy()
  doc.destroy()
  await wait(200)
}

async function assertRestored(room) {
  const { doc, provider } = await join(room)
  // Checked at the moment of sync: the client assigns default roles right then.
  assert.deepStrictEqual(doc.getMap('shared').get('roles'), { a: 'interviewer' })
  assert.strictEqual(doc.getText('monaco').toString(), 'def solve(): pass')
  provider.destroy()
  doc.destroy()
}

beforeEach(async () => {
  cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'mockpad-test-'))
  await startServer()
})
afterEach(stopServer)

test('a room is intact after everyone leaves and one person returns', async () => {
  await writeLikeTheApp('rejoin')
  await assertRestored('rejoin')
})

test('a room is intact after a server restart', async () => {
  await writeLikeTheApp('restart')
  await stopServer()
  await startServer()
  await assertRestored('restart')
})

test('telemetry aggregates allowed events, ignores others, and survives a restart', async () => {
  const send = (body) => fetch(`${BASE}/telemetry`, { method: 'POST', body })
  assert.strictEqual((await send('not json')).status, 400)
  assert.strictEqual((await send(JSON.stringify({
    events: [
      { type: 'count', name: 'run_ok' },
      { type: 'count', name: 'made_up' },
      { type: 'timing', name: 'run_python', ms: 300 },
      { type: 'timing', name: 'run_python', ms: 'slow' },
      { type: 'error', name: 'TypeError', where: 'Room.js:1:2' },
    ],
  }))).status, 204)
  assert.strictEqual((await fetch(`${BASE}/api/admin/telemetry`)).status, 401)

  await stopServer()
  await startServer()
  const { days, errors } = await (await fetch(`${BASE}/api/admin/telemetry`, admin)).json()
  const now = days.at(-1)
  assert.strictEqual(now.counts.run_ok, 1)
  assert.strictEqual(now.counts.made_up, undefined)
  assert.deepStrictEqual(now.timings.run_python, { n: 1, p50: 300, p95: 300, max: 300 })
  assert.strictEqual(errors[0].name, 'TypeError')
})

test('telemetry never stores free text and always answers', async () => {
  const send = (events) => fetch(`${BASE}/telemetry`, {
    method: 'POST', body: JSON.stringify({ events }), signal: AbortSignal.timeout(2000),
  })
  const unprintable = { toString: 1, valueOf: 1 }
  await send([{ type: 'error', name: 'my secret', where: 'print(secret)' }])
  await send([{ type: 'error', name: unprintable, where: unprintable }])
  await send([{ type: 'timing', name: 'run_python', ms: unprintable }])
  const { errors } = await (await fetch(`${BASE}/api/admin/telemetry`, admin)).json()
  assert.deepStrictEqual(errors.map(({ name, where, count }) => ({ name, where, count })), [
    { name: 'OtherError', where: 'unknown', count: 2 },
  ])
})

test('a malformed room address is refused instead of left open', async () => {
  const ws = new WebSocket(`ws://localhost:${PORT}/%E0%A4%A`)
  const [code] = await once(ws, 'close', { signal: AbortSignal.timeout(2000) })
  assert.strictEqual(code, 1008)
})

test('a restart does not let someone bring an ended room back', async () => {
  await writeLikeTheApp('ended')
  await fetch(`${BASE}/end-room`, { method: 'POST', body: JSON.stringify({ roomId: 'ended' }) })
  await stopServer()
  await startServer()
  const ws = new WebSocket(`ws://localhost:${PORT}/ended?joinedMsAgo=60000`)
  assert.strictEqual((await once(ws, 'close', { signal: AbortSignal.timeout(3000) }))[0], 4000)
  const { doc, provider } = await join('ended') // a fresh visit is fine
  assert.strictEqual(doc.getText('monaco').toString(), '')
  provider.destroy()
  doc.destroy()
})

test('an oversized request to end a room is cut off', async () => {
  await assert.rejects(fetch(`${BASE}/end-room`, { method: 'POST', body: 'x'.repeat(1024 * 1024) }))
  assert.strictEqual((await fetch(`${BASE}/health`)).status, 200)
})

test('an unused room is deleted after its time, also when the server was restarted, and may be opened again', async () => {
  await writeLikeTheApp('unused')
  await stopServer()
  await wait(600)
  await startServer({ ROOM_KEEP_MS: 500, SWEEP_MS: 100 })
  await wait(300)
  const { doc, provider } = await join('unused') // not refused: nobody ended it
  assert.strictEqual(doc.getText('monaco').toString(), '')
  provider.destroy()
  doc.destroy()
})

test('a room is not deleted while someone keeps working, and is ended when left untouched', async () => {
  await stopServer()
  await startServer({ ROOM_KEEP_MS: 700, SWEEP_MS: 50 })
  const { doc, provider } = await join('busy')
  let closedWith = null
  provider.ws.addEventListener('close', ({ code }) => { closedWith = code; provider.shouldConnect = false })
  for (let i = 0; i < 10; i++) {
    doc.getText('monaco').insert(0, 'x')
    await wait(150)
  }
  assert.strictEqual(closedWith, null)
  await wait(1200)
  assert.strictEqual(closedWith, 4000)
  provider.destroy()
  doc.destroy()
})

test('rooms nobody is in leave memory but not the disk', async () => {
  await writeLikeTheApp('stored')
  assert.strictEqual((await (await fetch(`${BASE}/health`)).json()).rooms, 0)
  await assertRestored('stored')
})
