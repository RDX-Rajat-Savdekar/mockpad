import { test } from 'node:test'
import assert from 'node:assert'
import { fakeStorage } from './helpers.js'
import { notesKey, readNotes } from '../src/utils/roomId.js'

test('notes from before they were kept per room move to the first room opened', () => {
  fakeStorage()
  localStorage.setItem('mockpad-notes-me', 'old notes')
  assert.strictEqual(readNotes('a', 'me'), 'old notes')
  assert.strictEqual(localStorage.getItem(notesKey('a', 'me')), 'old notes')
  assert.strictEqual(readNotes('b', 'me'), '')
})

test('a room keeps its own notes, also when they are empty', () => {
  fakeStorage()
  localStorage.setItem('mockpad-notes-me', 'old notes')
  localStorage.setItem(notesKey('a', 'me'), '')
  assert.strictEqual(readNotes('a', 'me'), '')
})

test('old notes stay where they are when storage is full', () => {
  fakeStorage({ limit: 30 })
  localStorage.setItem('mockpad-notes-me', 'old notes')
  assert.strictEqual(readNotes('a-long-room-id', 'me'), 'old notes')
  assert.strictEqual(localStorage.getItem('mockpad-notes-me'), 'old notes')
})
