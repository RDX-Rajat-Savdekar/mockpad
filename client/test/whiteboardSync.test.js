import test from 'node:test'
import assert from 'node:assert/strict'
import * as Y from 'yjs'
import { mergeElements, throttle, writeElements } from '../src/utils/whiteboardSync.js'

const IDLE = { newElement: null, multiElement: null, editingTextElement: null, resizingElement: null }

function shape(id, props = {}) {
  return {
    id, type: 'rectangle', index: 'a0', version: 1, versionNonce: 100, isDeleted: false,
    x: 0, y: 0, width: 10, height: 10, angle: 0, groupIds: [], boundElements: null, ...props,
  }
}

// Stands in for one browser: a scene, a Yjs client, and the same steps Whiteboard.jsx runs.
function person(clientID) {
  const doc = new Y.Doc()
  doc.clientID = clientID
  const map = doc.getMap('whiteboardElements')
  const p = {
    doc,
    map,
    scene: [],
    appState: IDLE,
    pull() { p.scene = mergeElements(map, p.scene, p.appState) ?? p.scene },
    push() { writeElements(map, p.scene) },
    draw(el) { p.scene = [...p.scene.filter(e => e.id !== el.id), el]; p.push() },
    get(id) { return p.scene.find(e => e.id === id) },
  }
  map.observe((event) => {
    if (event.transaction.local) return
    p.pull()
    p.push()
  })
  return p
}

function connect(a, b) {
  const link = { online: true }
  const send = (from, to) => Y.applyUpdate(to.doc, Y.encodeStateAsUpdate(from.doc, Y.encodeStateVector(to.doc)))
  const relay = (from, to) => from.doc.on('update', () => { if (link.online) send(from, to) })
  relay(a, b)
  relay(b, a)
  link.reconnect = () => { link.online = true; send(a, b); send(b, a) }
  return link
}

function countUpdates(doc) {
  const seen = { count: 0, bytes: 0 }
  doc.on('update', (update) => { seen.count++; seen.bytes += update.length })
  return seen
}

test('only the changed element is written', () => {
  const a = person(1)
  a.scene = Array.from({ length: 150 }, (_, i) => shape(`s${i}`))
  a.push()
  const all = Y.encodeStateAsUpdate(a.doc).length

  const seen = countUpdates(a.doc)
  a.push()
  assert.equal(seen.count, 0)

  Object.assign(a.scene[3], { x: 50, version: 2 })
  a.push()
  assert.equal(seen.count, 1)
  assert.ok(seen.bytes < all / 50)
})

test('two people drawing different shapes at once both keep their work', () => {
  const a = person(1)
  const b = person(2)
  const link = connect(a, b)
  link.online = false
  a.draw(shape('from-a'))
  b.draw(shape('from-b'))
  link.reconnect()
  assert.deepEqual(a.scene.map(e => e.id), ['from-a', 'from-b'])
  assert.deepEqual(b.scene, a.scene)
})

for (const [newerClient, olderClient] of [[1, 2], [2, 1]]) {
  test(`an older concurrent write cannot undo a newer one (newer from client ${newerClient})`, () => {
    const newer = person(newerClient)
    const older = person(olderClient)
    const link = connect(newer, older)
    newer.draw(shape('s'))
    link.online = false
    older.draw(shape('s', { version: 2, x: 2 }))
    newer.draw(shape('s', { version: 5, x: 5 }))
    link.reconnect()
    for (const p of [newer, older]) {
      assert.equal(p.get('s').x, 5)
      assert.equal(p.map.get('s').version, 5)
    }
  })
}

test('equal versions settle on the lower nonce for everyone', () => {
  const a = person(1)
  const b = person(2)
  const link = connect(a, b)
  link.online = false
  a.draw(shape('s', { version: 2, versionNonce: 9, x: 9 }))
  b.draw(shape('s', { version: 2, versionNonce: 4, x: 4 }))
  link.reconnect()
  assert.equal(a.get('s').x, 4)
  assert.equal(b.get('s').x, 4)
  assert.equal(a.map.get('s').x, 4)
})

test('deletions and stacking order reach everyone', () => {
  const a = person(1)
  const b = person(2)
  connect(a, b)
  a.draw(shape('one', { index: 'a1' }))
  a.draw(shape('two', { index: 'a2' }))
  a.draw(shape('three', { index: 'a3' }))
  b.draw(shape('three', { index: 'a0', version: 2 }))
  b.draw(shape('two', { index: 'a2', version: 2, isDeleted: true }))
  assert.deepEqual(a.scene.map(e => e.id), ['three', 'one', 'two'])
  assert.equal(a.get('two').isDeleted, true)
})

test('joining with a scene that has not loaded yet cannot erase the shared drawing', () => {
  const a = person(1)
  const b = person(2)
  a.draw(shape('s'))
  connect(a, b).reconnect()
  // Excalidraw empties its scene while starting up and reports that as a change
  b.scene = []
  b.push()
  b.pull()
  assert.deepEqual(a.scene.map(e => [e.id, e.isDeleted]), [['s', false]])
  assert.deepEqual(b.scene, a.scene)
})

for (const field of ['newElement', 'multiElement', 'editingTextElement', 'resizingElement']) {
  test(`a remote change leaves the ${field} alone until the edit ends`, () => {
    const a = person(1)
    const b = person(2)
    connect(a, b)
    a.draw(shape('mine'))
    const mine = a.get('mine')
    a.appState = { ...IDLE, [field]: mine }

    b.draw(shape('mine', { version: 7, x: 7 }))
    b.draw(shape('other'))
    assert.equal(a.get('mine'), mine)
    assert.ok(a.get('other'))

    a.appState = IDLE
    a.pull()
    assert.equal(a.get('mine').x, 7)
  })
}

test('freedraw pressures survive repeated trips as Float32Array', () => {
  const a = person(1)
  const b = person(2)
  connect(a, b)
  a.draw(shape('ink', { type: 'freedraw', points: [[0, 0], [1, 1]], pressures: [0.5, 0.25] }))
  assert.deepEqual(b.get('ink').pressures, Float32Array.from([0.5, 0.25]))

  b.draw({ ...b.get('ink'), x: 10, version: 2 })
  assert.equal(a.get('ink').x, 10)
  assert.deepEqual(a.get('ink').pressures, Float32Array.from([0.5, 0.25]))
})

test('changing a scene element in place does not change the shared copy', () => {
  const a = person(1)
  a.draw(shape('s', { points: [[0, 0]] }))
  a.get('s').points.push([1, 1])
  assert.equal(a.map.get('s').points.length, 1)
})

test('receiving a change writes nothing back', () => {
  const a = person(1)
  const b = person(2)
  connect(a, b)
  const seen = countUpdates(b.doc)
  a.draw(shape('s'))
  assert.equal(seen.count, 1)
})

test('throttle runs at once, then with the latest value, and flush sends what is waiting', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const calls = []
  const send = throttle((value) => calls.push(value), 150)
  send(1)
  send(2)
  send(3)
  assert.deepEqual(calls, [1])
  t.mock.timers.tick(150)
  assert.deepEqual(calls, [1, 3])
  send(4)
  send.flush()
  assert.deepEqual(calls, [1, 3, 4])
  send.flush()
  t.mock.timers.tick(500)
  assert.deepEqual(calls, [1, 3, 4])
})
