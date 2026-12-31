const assert = require('assert/strict')
const test = require('node:test')
const { WebSocketServer } = require('ws')
const { openMuse } = require('../../interview/muse')

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// Stands in for Muse, which says nothing when it ignores a request for a reply.
async function start(t, onReply, more) {
  const server = new WebSocketServer({ port: 0, host: '127.0.0.1' })
  await new Promise((r) => server.on('listening', r))
  let socket
  let asked = 0
  const seen = []
  const say = (type, message = {}) => socket.send(JSON.stringify({ type, message: { type, ...message } }))
  const ready = new Promise((resolve) => {
    server.on('connection', (ws) => {
      socket = ws
      ws.once('message', () => {
        ws.on('message', (data) => JSON.parse(data).type === 'response.create' && onReply(say, asked += 1))
        say('session.created')
      })
    })
    t.line = openMuse({ key: 'k', url: `ws://127.0.0.1:${server.address().port}`, instructions: '', voice: 'v', patience: 600, replyMs: 60, ...more,
      on: { ready: resolve, turn: () => seen.push('turn'), done: (s) => seen.push(s), closed: (r) => seen.push(r), interrupted: () => seen.push('interrupted') } })
  })
  t.after(() => { t.line.close(); server.close() })
  await ready
  return { say, seen, line: t.line, asked: () => asked }
}
const answer = (say) => { say('response.created'); say('response.done', { response: { status: 'completed' } }) }

test('a reply asked for just as the person talks again does not block the next one', async (t) => {
  const muse = await start(t, (say, n) => n > 1 && answer(say))
  muse.line.reply() // ignored by Muse
  muse.say('input_audio_buffer.speech_started')
  await wait(20)
  muse.line.reply() // still talking, so nothing is asked
  assert.equal(muse.asked(), 1)
  muse.say('input_audio_buffer.committed', { item_id: 'a' })
  await wait(20)
  muse.line.reply()
  await wait(20)
  assert.equal(muse.asked(), 2)
  assert.deepEqual(muse.seen, ['interrupted', 'turn', 'completed'])
})

test('a lost request is sent once more', async (t) => {
  const muse = await start(t, (say, n) => n === 2 && answer(say))
  muse.line.reply()
  await wait(120)
  assert.deepEqual(muse.seen, ['completed'])
})

test('two lost requests open a new connection instead of waiting forever', async (t) => {
  const muse = await start(t, () => {})
  muse.line.reply()
  await wait(200)
  assert.equal(muse.asked(), 2)
  assert.deepEqual(muse.seen, ['dropped'])
})
