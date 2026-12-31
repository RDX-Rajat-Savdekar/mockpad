const assert = require('assert/strict')
const fs = require('fs')
const os = require('os')
const path = require('path')
const test = require('node:test')
const Y = require('yjs')
const { createRoomSessions } = require('../roomSessions')
const { createTelemetry } = require('../telemetry')

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

test('a room session holds how far people got and nothing they wrote', async () => {
  const records = []
  const sessions = createRoomSessions({ record: (r) => records.push(r), gapMs: 20 })
  const doc = new Y.Doc()
  const shared = doc.getMap('shared')
  sessions.join('secret-room', 1)
  sessions.join('secret-room', 2)
  doc.getText('monaco').insert(0, 'my private code')
  shared.set('round', 'algorithms')
  doc.getMap('whiteboardElements').set('gone', { isDeleted: true })
  shared.set('output', 'private output')
  sessions.empty('secret-room', doc)
  sessions.join('secret-room', 1) // a reload is not a second session
  await wait(40)
  assert.equal(records.length, 0)
  shared.set('scorecard-private-id', {})
  sessions.empty('secret-room', doc)
  await wait(40)
  assert.equal(records.length, 1)
  assert.deepEqual(records[0].steps.sort(), ['code', 'ran', 'scored', 'together'])
  assert.equal(records[0].people, 2)
  assert.equal(records[0].round, 'algorithms')
  assert.doesNotMatch(JSON.stringify(records), /secret|private/)

  for (const round of ['rajat-savdekar', undefined, 'Rajat <b>', { a: 1 }, 'x'.repeat(99), 7]) {
    shared.set('round', round)
    sessions.join('r', 1)
    sessions.finish('r', doc)
    assert.equal(records.at(-1).round, '')
  }
  doc.getMap('whiteboardElements').set('box', { type: 'rectangle' })
  sessions.join('drawn', 1)
  sessions.finish('drawn', doc)
  assert.ok(records.at(-1).steps.includes('board'))
  sessions.join('still open', 1)
  sessions.finishAll(new Map())
  assert.deepEqual(records.at(-1).steps, [])
})

test('sessions are saved, read again, and only recent ones are shown', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mockpad-telemetry-'))
  const first = createTelemetry(dir)
  const record = { kind: 'interview', at: Date.now(), steps: [] }
  first.session({ kind: 'room', at: Date.now() - 200 * 86400000, steps: [] })
  first.session({ kind: 'room', at: Date.now() - 60 * 86400000, steps: [] })
  first.session(record)
  record.steps.push('report')
  first.ingestClient({ events: [{ type: 'count', name: 'visitor' }, { type: 'count', name: 'page_interview' }, { type: 'count', name: 'page_someone' }] })
  first.flush()
  const again = createTelemetry(dir)
  assert.deepEqual(again.summary(30).sessions.map((s) => s.steps), [['report']])
  assert.equal(again.summary(90).sessions.length, 2)
  assert.deepEqual(again.summary(30).days.at(-1).counts, { visitor: 1, page_interview: 1 })
})

test('damaged saved sessions are left out', () => {
  for (const sessions of [{}, [null, 5, { at: 'x' }], 'text']) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mockpad-telemetry-'))
    fs.writeFileSync(path.join(dir, 'daily.json'), JSON.stringify({ days: {}, errors: [], sessions }))
    const telemetry = createTelemetry(dir)
    assert.deepEqual(telemetry.summary(30).sessions, [])
    telemetry.session({ kind: 'room', at: Date.now(), steps: [] })
    telemetry.flush()
  }
})
