const assert = require('assert/strict')
const fs = require('fs')
const os = require('os')
const path = require('path')
const test = require('node:test')
const WebSocket = require('ws')
const { createInterviews } = require('../../interview')

const CODE = 'a-long-enough-code'
const ENV = { MUSE_API_KEY: 'k', AI_ACCESS_CODE: CODE }
const START = { type: 'start', round: 'coding', question: 'Return the k most common words.' }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// A server whose Muse is a stand-in, and a way to open pages on it.
async function setUp(t, options = {}) {
  const dataDir = options.dataDir ?? fs.mkdtempSync(path.join(os.tmpdir(), 'mockpad-interview-'))
  const lines = []
  const interviews = createInterviews({
    env: ENV,
    review: async () => ({ review: { summary: 'Good' }, pictures: null }),
    ...options,
    dataDir,
    open: ({ on, history }) => {
      const line = { on, history: [...history], heard: 0, closed: false, note() {}, reply() {}, hush() {}, hear() { line.heard += 1 }, close() { line.closed = true }, drop() {} }
      lines.push(line)
      setImmediate(() => on.ready())
      return line
    },
  })
  const site = new WebSocket.Server({ port: 0, host: '127.0.0.1' })
  await new Promise((r) => site.on('listening', r))
  site.on('connection', interviews.connect)
  t.after(() => { for (const ws of site.clients) ws.terminate(); site.close() })
  async function page(origin = 'http://localhost:5173', code = CODE) {
    const ws = new WebSocket(`ws://127.0.0.1:${site.address().port}`, { origin })
    const got = []
    ws.on('message', (data) => got.push(JSON.parse(data)))
    const closed = new Promise((r) => ws.on('close', r))
    await new Promise((r) => ws.on('open', r))
    if (code) ws.send(JSON.stringify({ type: 'unlock', code }))
    const next = async (type, ms = 2000) => {
      for (let i = 0; i < ms / 5; i += 1) {
        const at = got.findIndex((m) => m.type === type)
        if (at >= 0) return got.splice(at, 1)[0]
        await wait(5)
      }
      throw new Error(`no ${type}, only ${got.map((m) => m.type)}`)
    }
    return { ws, got, closed, next, send: (m) => ws.send(JSON.stringify(m)) }
  }
  return { interviews, lines, page, dataDir }
}

test('off without a key or a good code, and closed to other sites', async (t) => {
  for (const env of [{ AI_ACCESS_CODE: CODE }, { MUSE_API_KEY: 'k' }, { ...ENV, AI_ACCESS_CODE: 'short' }]) {
    const { page } = await setUp(t, { env })
    assert.equal((await (await page()).next('status')).state, 'unavailable')
  }
  const open = await setUp(t)
  assert.equal(await (await open.page('https://evil.example')).closed, 1008)
  const live = await setUp(t, { env: { ...ENV, NODE_ENV: 'production' } })
  assert.equal(await (await live.page()).closed, 1008)
  assert.equal((await (await live.page('https://mockpad-kappa.vercel.app')).next('status')).state, 'ready')
  assert.equal((await (await live.page('https://mockpad.rajatsavdekar.dev')).next('status')).state, 'ready')
})

test('nothing starts, and nothing is paid for, without the right code', async (t) => {
  const { page, lines } = await setUp(t)
  const p = await page(undefined, null)
  p.send(START)
  assert.equal((await p.next('error')).reason, 'code')
  p.send({ type: 'unlock', code: 'wrong' })
  p.send({ type: 'unlock', code: CODE }) // too soon after a wrong one
  assert.equal((await p.next('error')).reason, 'code')
  p.send(START)
  assert.equal((await p.next('error')).reason, 'code')
  p.send({ type: 'unlock', code: CODE })
  await p.next('unlocked')
  p.send({ ...START, round: 'toString' })
  await p.next('error')
  assert.equal(lines.length, 0)
  p.send(START)
  await p.next('started')
  assert.equal(lines.length, 1)
})

test('an interview outlives its socket, and ends when nobody comes back', async (t) => {
  const { page, lines, interviews } = await setUp(t, { backMs: 150 })
  const first = await page()
  first.send(START)
  const { id } = await first.next('started')
  first.ws.terminate()
  await wait(40)
  assert.equal(lines[0].closed, true)
  const second = await page()
  second.send({ type: 'back', id })
  await second.next('started')
  await second.next('turns')
  assert.equal(lines.length, 2)
  second.ws.send(Buffer.alloc(1024))
  await wait(20)
  assert.equal(lines[1].heard, 1)
  second.ws.terminate()
  await wait(250)
  assert.equal(interviews.live(), 0)
  const third = await page()
  third.send({ type: 'back', id })
  await third.next('gone')
})

test('a guessed id does not open somebody’s interview', async (t) => {
  const { page } = await setUp(t)
  const p = await page()
  for (const id of ['x', null, '__proto__']) {
    p.send({ type: 'back', id })
    await p.next('gone')
  }
})

test('two at once, then the place is free again, with a review', async (t) => {
  const { page, lines } = await setUp(t, { maxAtOnce: 2 })
  const [a, b, c] = [await page(), await page(), await page()]
  a.send(START)
  b.send(START)
  await a.next('started')
  await b.next('started')
  c.send(START)
  assert.match((await c.next('error')).message, /busy/)
  lines[0].on.turn('u1')
  lines[0].on.heard('u1', 'I would count them')
  a.send({ type: 'end' })
  await a.next('ended')
  assert.equal((await a.next('review')).review.summary, 'Good')
  c.send(START)
  await c.next('started')
})

test('the day’s minutes are counted over a restart', async (t) => {
  const env = { ...ENV, INTERVIEW_MINUTES_PER_DAY: '1' }
  const one = await setUp(t, { env })
  const p = await one.page()
  p.send(START)
  await p.next('started')
  await wait(60)
  p.send({ type: 'end' })
  await p.next('ended')
  const two = await setUp(t, { env, dataDir: one.dataDir })
  const q = await two.page()
  q.send(START)
  assert.match((await q.next('error')).message, /used up/)
})

test('an interview nobody takes part in ends by itself', async (t) => {
  const { page } = await setUp(t, { idleMs: 60, tickMs: 20 })
  const p = await page()
  p.send(START)
  assert.match((await p.next('ended')).message, /nothing happened/)
})

test('nonsense closes the socket and nothing else', async (t) => {
  const { page } = await setUp(t)
  const p = await page()
  p.ws.send('{')
  assert.equal(await p.closed, 1003)
  await (await page()).next('status')
})

test('pressing without end does not open connections without end', async (t) => {
  const { page, lines } = await setUp(t)
  const p = await page()
  p.send(START)
  await p.next('started')
  p.send({ type: 'pause', name: 'constructor' })
  p.send({ type: 'pad', text: { a: 1 } })
  for (let i = 0; i < 100; i += 1) p.send({ type: i % 2 ? 'pause' : 'resume' })
  for (let i = 0; i < 500; i += 1) p.ws.send(Buffer.alloc(1024))
  await p.next('notice')
  await wait(50)
  assert.ok(lines.length <= 10, `${lines.length} lines`)
  assert.ok(lines.reduce((n, line) => n + line.heard, 0) <= 110)
  assert.equal(p.ws.readyState, WebSocket.OPEN)
})

test('a damaged usage file or a full disk does not keep a paid line open', async (t) => {
  const { interviews, page, lines, dataDir } = await setUp(t, { backMs: 60, tickMs: 20 })
  const p = await page()
  p.send(START)
  await p.next('started')
  await wait(30)
  fs.rmSync(dataDir, { recursive: true })
  fs.writeFileSync(dataDir, 'not a folder')
  await wait(50)
  p.ws.terminate()
  await wait(40)
  assert.equal(lines[0].closed, true)
  await wait(80)
  assert.equal(interviews.live(), 0)
  fs.rmSync(dataDir)

  const damaged = fs.mkdtempSync(path.join(os.tmpdir(), 'mockpad-interview-'))
  fs.writeFileSync(path.join(damaged, 'interview-usage.json'), '{"day":')
  const next = await setUp(t, { dataDir: damaged })
  const q = await next.page()
  q.send(START)
  await q.next('started')
})

test('after coming back on a new socket, the next interview needs no code', async (t) => {
  const { page } = await setUp(t)
  const p = await page()
  p.send(START)
  const { id } = await p.next('started')
  p.ws.terminate()
  const q = await page(undefined, null)
  q.send({ type: 'back', id })
  await q.next('started')
  q.send({ type: 'end' })
  await q.next('ended')
  q.send(START)
  await q.next('started')
})

test('guessing codes over many sockets is slowed down too', async (t) => {
  const { page } = await setUp(t)
  const reasons = []
  for (let i = 0; i < 24; i += 1) {
    const p = await page(undefined, null)
    p.send({ type: 'unlock', code: i ? `guess-${i}` : { toString: 1 } })
    if (i >= 20) reasons.push((await p.next('error')).reason)
    p.ws.close()
    await p.closed
  }
  assert.deepEqual(new Set(reasons), new Set(['wait']))
})

test('one record says how long an interview was and how far it got, not what was said', async (t) => {
  const records = []
  const { page, lines } = await setUp(t, { onFinish: (r) => records.push(r) })
  const me = await page()
  await me.next('unlocked')
  me.send(START)
  await me.next('started')
  await wait(20)
  lines[0].on.turn('a')
  lines[0].on.heard('a', 'I would use a private heap')
  me.send({ type: 'pad', text: 'private code' })
  me.send({ type: 'end' })
  await me.next('review')
  assert.equal(records.length, 1)
  assert.equal(records[0].round, 'coding')
  assert.deepEqual(records[0].steps, ['answered', 'code', 'report'])
  assert.doesNotMatch(JSON.stringify(records), /private/)
})

test('a quiet interview hangs up, costs nothing, and goes on when the person does something', async (t) => {
  const { page, lines, dataDir } = await setUp(t, { restMs: 60, tickMs: 10 })
  const state = async (p, wanted) => { while ((await p.next('state')).state !== wanted); }
  const spent = () => JSON.parse(fs.readFileSync(path.join(dataDir, 'interview-usage.json'), 'utf8')).ms
  const p = await page()
  p.send(START)
  await state(p, 'resting')
  assert.equal(lines[0].closed, true)
  const paid = spent()
  await wait(100)
  assert.equal(spent(), paid)
  assert.equal(lines.length, 1)
  for (const act of [{ type: 'pad', text: 'x = 1' }, { type: 'reconnect' }, { type: 'press', name: 'hint' }, { type: 'away', on: false }]) {
    const before = lines.length
    if (act.type === 'away') p.send({ type: 'away', on: true })
    p.send(act)
    await state(p, 'connecting')
    assert.equal(lines.length, before + 1)
    await state(p, 'resting')
    assert.equal(lines.at(-1).closed, true)
  }
  p.send({ type: 'pause' }) // the helper can be asked straight away
  await state(p, 'connecting')
  p.send({ type: 'end' })
  await p.next('ended')
})

test('behind another tab it hangs up sooner, and typing keeps it open', async (t) => {
  const { page, lines } = await setUp(t, { restMs: 5000, awayRestMs: 300, tickMs: 10 }) // far longer than a slow computer stalls
  const p = await page()
  p.send(START)
  await p.next('started')
  await wait(400)
  assert.equal(lines[0].closed, false)
  p.send({ type: 'away', on: true })
  for (let i = 0; i < 8; i += 1) {
    p.send({ type: 'pad', text: `x${i}` })
    await wait(50)
  }
  assert.equal(lines[0].closed, false)
  await wait(600)
  assert.equal(lines[0].closed, true)
})

test('losing the connection again and again does not keep a forgotten interview alive', async (t) => {
  const { page, lines, interviews } = await setUp(t, { restMs: 60, idleMs: 400, tickMs: 10 })
  const first = await page()
  first.send(START)
  const { id } = await first.next('started')
  await wait(100)
  assert.equal(lines.length, 1)
  for (let i = 0, last = first; i < 3; i += 1) {
    last.ws.terminate()
    last = await page()
    last.send({ type: 'back', id })
    await last.next('started')
    for (const again of [{ type: 'pad', text: '' }, { type: 'notes', text: '' }, { type: 'drawing', drawing: { boxes: [], arrows: [] } }, { type: 'away', on: false }]) last.send(again)
    await wait(60)
    assert.equal(last.got.findLast((m) => m.type === 'state').state, 'resting')
  }
  assert.equal(lines.length, 1)
  await wait(250)
  assert.equal(interviews.live(), 0)
})

test('a long reply is heard to its end, and a quiet pause is not paid for when the helper is asked', async (t) => {
  const { page, lines, dataDir } = await setUp(t, { restMs: 60, tickMs: 10 })
  const p = await page()
  p.send(START)
  await p.next('started')
  await wait(20)
  lines[0].on.speaking()
  lines[0].on.audio('A'.repeat(64 * 300)) // 300 ms
  await wait(200)
  assert.equal(lines[0].closed, false)
  await wait(250)
  assert.equal(lines[0].closed, true)
  const spent = () => JSON.parse(fs.readFileSync(path.join(dataDir, 'interview-usage.json'), 'utf8')).ms
  const paid = spent()
  await wait(100)
  p.send({ type: 'pause' })
  await wait(5)
  assert.ok(spent() - paid < 50)
})

async function page1({ page }) {
  const p = await page()
  p.send(START)
  return p
}

// Stops a server the way a release does, and starts the next one on the same disk.
async function restart(t, first, options = {}) {
  first.interviews.saveAll()
  return setUp(t, { ...options, dataDir: first.dataDir })
}
const savedFile = (dir) => path.join(dir, 'interviews-restart.json')

test('an interview goes on after the server was restarted', async (t) => {
  const first = await setUp(t)
  const p = await page1(first)
  const { id } = await p.next('started')
  await wait(30)
  const { on } = first.lines[0]
  on.turn('a'); on.heard('a', 'I would count the words in a map first.')
  await wait(1700)
  on.speaking(); on.text('And how large can that map get?'); on.done('completed')
  p.send({ type: 'pad', text: 'counts = {}' })
  p.send({ type: 'notes', text: 'O(n)' })
  await wait(50)
  first.interviews.saveAll()
  assert.equal(fs.statSync(savedFile(first.dataDir)).mode & 0o777, 0o600)
  assert.equal(first.lines[0].closed, true)

  const second = await setUp(t, { dataDir: first.dataDir })
  assert.equal(fs.existsSync(savedFile(first.dataDir)), false)
  assert.equal(second.interviews.live(), 1)
  assert.equal(second.lines.length, 0) // nothing is paid for until they are back
  const back = await second.page(undefined, null)
  back.send({ type: 'back', id })
  assert.equal((await back.next('started')).id, id)
  const { turns } = await back.next('turns')
  assert.deepEqual(turns.map((turn) => turn.text), ['I would count the words in a map first.', 'And how large can that map get?'])
  await wait(30)
  assert.equal(second.lines.length, 1)
  assert.equal(second.lines[0].history.length, 2)
  // The next thing it says must not replace an earlier one on the page.
  second.lines[0].on.speaking(); second.lines[0].on.text('Welcome back.'); second.lines[0].on.done('completed')
  await wait(20)
  const said = back.got.filter((m) => m.type === 'turn').at(-1)
  assert.equal(said.text, 'Welcome back.')
  assert.ok(!turns.some((turn) => turn.id === said.id))
  back.send({ type: 'end' })
  await back.next('ended')
  assert.ok((await back.next('review')).review)
})

test('a pause survives a restart too, and a second restart', async (t) => {
  const first = await setUp(t)
  const p = await page1(first)
  const { id } = await p.next('started')
  await wait(30)
  first.lines[0].on.speaking(); first.lines[0].on.text('Hello, shall we?'); first.lines[0].on.done('completed')
  p.send({ type: 'pause' })
  await wait(50)
  first.lines[1].on.speaking(); first.lines[1].on.text('What is unclear?'); first.lines[1].on.done('completed')
  const second = await restart(t, first)
  const third = await restart(t, second)
  const back = await third.page(undefined, null)
  back.send({ type: 'back', id })
  await back.next('started')
  assert.equal((await back.next('state')).mode, 'help')
  await wait(30)
  assert.deepEqual(third.lines[0].history.map((turn) => turn.text), ['What is unclear?'])
  back.send({ type: 'resume' })
  await wait(50)
  assert.deepEqual(third.lines[1].history.map((turn) => turn.text), ['Hello, shall we?'])
})

test('a saved interview nobody comes back to ends, and a damaged file stops nothing', async (t) => {
  const first = await setUp(t)
  await (await page1(first)).next('started')
  const finished = []
  const second = await restart(t, first, { backMs: 50, onFinish: (record) => finished.push(record) })
  await wait(150)
  assert.equal(second.interviews.live(), 0)
  assert.equal(finished.length, 1)
  for (const text of ['{"half', '[{}]', 'null']) {
    fs.writeFileSync(savedFile(first.dataDir), text)
    const next = await setUp(t, { dataDir: first.dataDir })
    assert.equal(next.interviews.live(), 0)
    assert.equal(fs.existsSync(savedFile(first.dataDir)), false)
  }
})

test('when it cannot be saved, people are told that it ended', async (t) => {
  const first = await setUp(t)
  const p = await page1(first)
  await p.next('started')
  fs.mkdirSync(savedFile(first.dataDir))
  assert.throws(() => first.interviews.saveAll()) // the folder in its place cannot be removed either
  assert.match((await p.next('ended')).message, /being updated/)
})
