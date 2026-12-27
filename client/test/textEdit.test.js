import test from 'node:test'
import assert from 'node:assert/strict'
import * as Y from 'yjs'
import { findEdit, movePosition } from '../src/utils/textEdit.js'
import { freeSpot } from '../src/utils/boardSpot.js'

test('finds the smallest edit and never splits an emoji', () => {
  const words = ['', 'a', 'aa', 'aba', 'one two', 'one 2 two', '😀', '😁', 'a😀b', 'a😁b', '😀😁', '😁😀']
  for (const before of words) {
    for (const after of words) {
      const { at, remove, insert } = findEdit(before, after)
      const text = new Y.Doc().getText('t')
      text.insert(0, before)
      if (remove) text.delete(at, remove)
      if (insert) text.insert(at, insert)
      assert.equal(text.toString(), after, `${before} → ${after}`)
    }
  }
  assert.deepEqual(findEdit('one two', 'one 2 two'), { at: 4, remove: 0, insert: '2 ' })
})

test('a cursor stays with its text when someone else edits', () => {
  assert.equal(movePosition(5, [{ insert: 'abc' }]), 8)
  assert.equal(movePosition(5, [{ retain: 5 }, { insert: 'abc' }]), 5)
  assert.equal(movePosition(5, [{ delete: 3 }]), 2)
  assert.equal(movePosition(5, [{ retain: 3 }, { delete: 10 }]), 3)
  assert.equal(movePosition(5, [{ retain: 1 }, { delete: 2 }, { insert: 'xyz' }]), 6)
  assert.equal(movePosition(5, [{ retain: 9 }, { delete: 2 }]), 5)
})

test('new shapes avoid the ones already there', () => {
  const size = { width: 150, height: 70 }
  const placed = []
  const view = { x: 0, y: 0, width: 560, height: 500 }
  for (let i = 0; i < 12; i++) placed.push({ ...freeSpot(placed, view, size), ...size })
  assert.equal(new Set(placed.map(({ x, y }) => `${x},${y}`)).size, 12)
  assert.ok(placed.slice(0, 5).every(({ x, y }) => x >= 0 && y >= 0 && x + 150 <= 560 && y + 70 <= 500))
  assert.deepEqual(freeSpot([], view, size), { x: 205, y: 215 })
  assert.deepEqual(freeSpot([], { x: 0, y: 0, width: 50, height: 50 }, size), { x: -38, y: 2 })
})
