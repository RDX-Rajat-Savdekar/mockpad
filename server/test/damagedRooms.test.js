const { test, beforeEach, afterEach } = require('node:test')
const assert = require('node:assert')
const { fork } = require('child_process')
const { once } = require('events')
const fs = require('fs')
const os = require('os')
const path = require('path')
const WebSocket = require('ws')
const Y = require('yjs')
const { LeveldbPersistence } = require('y-leveldb')
const { WebsocketProvider } = require('y-websocket')
const { createRoomStore } = require('../roomStore')

const PORT = 12361
const BASE = `http://localhost:${PORT}`
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let cwd
let server

async function start(env = {}) {
  server = fork(path.join(__dirname, '../index.js'), { cwd, silent: true, env: { ...process.env, PORT, ...env } })
  for (let i = 0; i < 50; i++) {
    try { await fetch(`${BASE}/health`, { signal: AbortSignal.timeout(1000) }); return } catch { await wait(100) }
  }
  throw new Error('server did not start')
}

// Writes straight to the disk, before the server runs. y-leveldb does not open a room here.
async function seed(rooms) {
  const ldb = new LeveldbPersistence(path.join(cwd, 'storage'))
  await ldb._transact(async (db) => {
    for (const [name, { updates }] of Object.entries(rooms)) {
      await db.put(['v1_sv', name], Buffer.from([0, 1, 0]))
      await db.batch(updates.map((value, i) => ({ type: 'put', key: ['v1', name, 'update', i], value: Buffer.from(value) })))
    }
  })
  for (const [name, { usedAt }] of Object.entries(rooms)) if (usedAt) await ldb.setMeta(name, 'usedAt', usedAt)
  await ldb.destroy()
}

// Every change, each building on the one before it.
function changes(count, text = 'x') {
  const doc = new Y.Doc()
  const updates = []
  doc.on('update', (u) => updates.push(u))
  for (let i = 0; i < count; i++) doc.getMap('shared').set('notes', `${text}${i}`)
  return updates
}

async function slowestAnswer(ms) {
  let slowest = 0
  for (const end = Date.now() + ms; Date.now() < end; await wait(20)) {
    const at = Date.now()
    await fetch(`${BASE}/health`, { signal: AbortSignal.timeout(10000) })
    slowest = Math.max(slowest, Date.now() - at)
  }
  return slowest
}

function join(room) {
  const doc = new Y.Doc()
  const provider = new WebsocketProvider(`ws://localhost:${PORT}`, room, doc, { WebSocketPolyfill: WebSocket, disableBc: true })
  return new Promise((resolve) => provider.on('sync', (ok) => ok && resolve({ doc, leave: () => { provider.destroy(); doc.destroy() } })))
}

beforeEach(() => { cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'mockpad-damaged-')) })
afterEach(async () => {
  if (!server || server.exitCode !== null || server.signalCode) return
  const exited = once(server, 'exit')
  server.kill()
  await exited
})

test('clearing an old damaged room does not hold anybody up', async () => {
  const [, ...updates] = changes(20000, 'x'.repeat(300)) // the first one is missing
  await seed({ old: { updates, usedAt: Date.now() - 1000 * 60 * 60 * 30 } })
  await start({ SWEEP_MS: '200' })
  assert.ok(await slowestAnswer(3000) < 1000)
  const { doc, leave } = await join('old')
  assert.equal(doc.getMap('shared').size, 0)
  leave()
})

test('a damaged room opens, takes new work and stays small, while others keep working', async () => {
  const [, ...updates] = changes(20000)
  await seed({ damaged: { updates, usedAt: Date.now() } })
  await start()
  const [slowest, { doc, leave }] = await Promise.all([slowestAnswer(3000), join('damaged')])
  assert.ok(slowest < 1000, `${slowest} ms`)
  doc.getText('monaco').insert(0, 'new work')
  await wait(300)
  leave()
  await wait(500)
  const again = await join('damaged')
  assert.equal(again.doc.getText('monaco').toString(), 'new work')
  again.leave()
})

test('a long whole room comes back complete, as one change', async () => {
  await seed({ whole: { updates: changes(3000) } })
  const ldb = new LeveldbPersistence(path.join(cwd, 'storage'))
  const store = createRoomStore(ldb, { maxBytes: 1e7 })
  const doc = new Y.Doc()
  await store.load('whole', doc)
  assert.equal(doc.getMap('shared').get('notes'), 'x2999')
  assert.equal(await ldb._transact((db) => db.keys({ gte: ['v1', 'whole', 'update', 0], lt: ['v1', 'whole', 'updatf'] }).all().then((k) => k.length)), 1)
  await store.add('whole', changes(1)[0]) // the next number still works
  await store.compact('whole')
  await ldb.destroy()
})

test('a room that is too large is refused, is not opened blank, and stops nobody else', async () => {
  const doc = new Y.Doc()
  const updates = []
  doc.on('update', (u) => updates.push(u))
  for (let i = 0; i < 300; i++) doc.getMap('shared').set(`note${i}`, 'x'.repeat(1000))
  await seed({ huge: { updates } })
  await start({ MAX_ROOM_BYTES: '100000' })
  for (let i = 0; i < 2; i++) {
    const [code] = await once(new WebSocket(`ws://localhost:${PORT}/huge`), 'close')
    assert.equal(code, 1009)
  }
  const { leave } = await join('other')
  leave()
  await wait(200)
  assert.equal((await (await fetch(`${BASE}/health`)).json()).rooms, 0)
})

test('a busy drawing is never too large because of what it replaced', async () => {
  const ldb = new LeveldbPersistence(path.join(cwd, 'storage'))
  const store = createRoomStore(ldb, { maxBytes: 100000 })
  for (const update of changes(600, 'x'.repeat(1000))) await store.add('busy', update) // 600 KB for 1 KB
  const opened = new Y.Doc()
  await store.load('busy', opened)
  assert.ok(opened.getMap('shared').get('notes').endsWith('x599'))
  assert.ok(Y.encodeStateAsUpdate(opened).length < 5000)
  await ldb.destroy()
})

test('changes stored in the wrong order still come together', async () => {
  const doc = new Y.Doc()
  const updates = []
  doc.on('update', (u) => updates.push(u))
  for (let i = 0; i < 500; i++) doc.getText('monaco').insert(i % 7, String(i))
  doc.getText('monaco').delete(3, 40)
  await seed({ mixed: { updates: [...updates.slice(1), updates[0]] } })
  const ldb = new LeveldbPersistence(path.join(cwd, 'storage'))
  const opened = new Y.Doc()
  await createRoomStore(ldb, { maxBytes: 1e7 }).load('mixed', opened)
  assert.equal(opened.getText('monaco').toString(), doc.getText('monaco').toString())
  await ldb.destroy()
})

test('a frozen process is ended and the next start knows', async () => {
  const noteFile = path.join(cwd, 'frozen.txt')
  const script = path.join(cwd, 'freeze.js')
  fs.writeFileSync(script, `require(${JSON.stringify(path.join(__dirname, '../watchdog'))}).startWatchdog({ stuckMs: 2000, noteFile: ${JSON.stringify(noteFile)}, onFrozen() { console.log('known'); process.exit() } })
setTimeout(() => { for (;;); }, 3500)`)
  const startedAt = Date.now()
  const [, signal] = await once(fork(script, { silent: true }), 'exit')
  assert.equal(signal, 'SIGKILL')
  assert.ok(Date.now() - startedAt > 3500) // not while it was alive
  const next = fork(script, { silent: true })
  const [said] = await once(next.stdout, 'data')
  assert.equal(String(said).trim(), 'known')
  assert.ok(!fs.existsSync(noteFile))
})
