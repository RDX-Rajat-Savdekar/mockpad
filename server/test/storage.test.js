const { test, beforeEach, afterEach } = require('node:test')
const assert = require('node:assert')
const { fork } = require('child_process')
const { once } = require('events')
const fs = require('fs')
const http = require('http')
const os = require('os')
const path = require('path')
const WebSocket = require('ws')
const Y = require('yjs')
const { WebsocketProvider } = require('y-websocket')
const { createEndedRooms } = require('../endedRooms')
const { createLimits } = require('../ai/limits')

const PORT = 12371
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let cwd
let running

function launch(env = {}) {
  const server = fork(path.join(__dirname, '../index.js'), { cwd, silent: true, env: { ...process.env, PORT, ...env } })
  running.push(server)
  return server
}
const health = () => fetch(`http://localhost:${PORT}/health`).then((res) => res.json(), () => null)
async function until(check) {
  for (let i = 0; i < 80; i++) {
    if (await check()) return
    await wait(100)
  }
  throw new Error('it never happened')
}

beforeEach(() => {
  cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'mockpad-test-'))
  running = []
})
afterEach(() => running.forEach((server) => server.kill('SIGKILL')))

test('a server that cannot have its port stops, so that it is started again', async () => {
  const other = http.createServer().listen(PORT)
  await once(other, 'listening')
  const [code] = await once(launch(), 'exit')
  other.close()
  assert.strictEqual(code, 1)
})

test('a server that cannot open its storage stops instead of refusing every room', async () => {
  launch({ PORT: PORT + 1 })
  await until(() => fs.existsSync(path.join(cwd, 'storage/LOCK')))
  const [code] = await once(launch(), 'exit')
  assert.strictEqual(code, 1)
})

test('a full disk shows in the health check, and nothing is lost once there is space', async () => {
  const env = { NODE_OPTIONS: `--require ${path.join(__dirname, 'failingDisk.js')}`, MIN_FREE_BYTES: '1', REPAIR_AFTER_MS: '1', HEAP_CHECK_MS: '600' }
  let server = launch({ ...env, MIN_FREE_BYTES: '1e18' }) // no space for now
  await until(health)
  const doc = new Y.Doc()
  const provider = new WebsocketProvider(`ws://localhost:${PORT}`, 'room', doc, { WebSocketPolyfill: WebSocket, disableBc: true })
  try {
    await once(provider, 'sync')
    doc.getText('monaco').insert(0, 'early ')
    await wait(200)
    assert.strictEqual((await health()).ok, true)
    fs.writeFileSync(path.join(cwd, 'full'), '')
    doc.getText('monaco').insert(6, 'late')
    await until(async () => (await health()).ok === false)
    await wait(800)
    assert.strictEqual(server.exitCode, null, 'it waits for space')

    server.kill('SIGKILL')
    await once(server, 'exit')
    server = launch(env)
    await until(health)
    await until(() => provider.synced)
    doc.getText('monaco').insert(10, '!')
    await once(server, 'exit') // by itself, as there is space
    fs.rmSync(path.join(cwd, 'full'))
    server = launch()
    await until(health)
    await until(() => provider.synced)
    await wait(300)
    assert.strictEqual((await health()).ok, true)
  } finally {
    provider.destroy()
    doc.destroy()
  }

  server.kill('SIGKILL')
  await once(server, 'exit')
  launch()
  await until(health)
  const later = new Y.Doc()
  const again = new WebsocketProvider(`ws://localhost:${PORT}`, 'room', later, { WebSocketPolyfill: WebSocket, disableBc: true })
  await once(again, 'sync')
  const text = later.getText('monaco').toString()
  again.destroy()
  later.destroy()
  assert.strictEqual(text, 'early late!')
})

test('a write that fails halfway leaves the saved file as it was', (t) => {
  const ended = path.join(cwd, 'ended.json')
  const usage = path.join(cwd, 'usage.json')
  const limits = () => createLimits({ perPerson: 9, perRoom: 9, perDay: 9, file: usage })
  createEndedRooms(ended).add('first')
  limits().take('room', 'person')

  const write = fs.writeFileSync
  t.mock.method(console, 'error', () => {})
  const full = t.mock.method(fs, 'writeFileSync', (file) => {
    write(file, '') // what a full disk leaves behind
    throw Object.assign(new Error('full'), { code: 'ENOSPC' })
  })
  createEndedRooms(ended).add('second')
  assert.throws(() => limits().take('room', 'person'))
  full.mock.restore()

  assert.strictEqual(createEndedRooms(ended).includes('first', '60000'), true)
  limits().take('room', 'person')
})

test('an interview that was kept for a restart is still kept when the server cannot start', async () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'mockpad-kept-'))
  const file = path.join(cwd, 'telemetry-data', 'interviews-restart.json')
  fs.mkdirSync(path.dirname(file))
  const talk = { turns: [], observed: [], pauses: [], mode: 'interview', pad: '', notes: '', drawing: { boxes: [], arrows: [] }, comments: [], notedUpTo: null, drawn: 0, sayId: 0, resting: false, autoDraw: true, elapsed: 5 }
  fs.writeFileSync(file, JSON.stringify([{ id: 'x', startedAt: 1, paidMs: 2, settings: { round: 'coding', question: 'Count the words.' }, talk }]))
  const taken = require('net').createServer().listen(0)
  await once(taken, 'listening')
  const env = { ...process.env, PORT: taken.address().port, MUSE_API_KEY: 'k', AI_ACCESS_CODE: 'a-long-enough-code' }
  const [code] = await once(fork(path.join(__dirname, '../index.js'), { cwd, silent: true, env }), 'exit')
  taken.close()
  assert.equal(code, 1)
  const [kept] = JSON.parse(fs.readFileSync(file, 'utf8'))
  assert.equal(kept.id, 'x')
  assert.deepEqual(kept.talk, talk)
})
