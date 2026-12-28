import { test } from 'node:test'
import assert from 'node:assert'
import { buildCommands, filterCommands, matchShortcut, shortcutLabel } from '../src/utils/commands.js'

const ROOM = { panels: [{ id: 'notes', label: 'Notes' }], role: 'interviewer', language: 'python', interviewType: 'leetcode', sideOpen: true, bottomOpen: true }
const ids = (changes) => buildCommands({ ...ROOM, ...changes }).map((c) => c.id)
const search = (query) => filterCommands(buildCommands(ROOM), query).map((c) => c.id)
const press = (key, keys = {}) => ({ key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, ...keys })

test('only the interviewer can choose a question or end the interview', () => {
  for (const id of ['choose-question', 'end']) {
    assert.ok(ids().includes(id))
    assert.ok(!ids({ role: 'interviewee' }).includes(id))
    assert.ok(!ids({ role: 'viewer' }).includes(id))
  }
})

test('offers what can be done now, not what is already so', () => {
  assert.ok(ids().includes('run') && !ids().includes('stop'))
  assert.ok(ids({ isRunning: true }).includes('stop') && !ids({ isRunning: true }).includes('run'))
  assert.ok(ids({ timerRunning: true }).includes('timer-pause') && !ids({ timerRunning: true }).includes('timer-start'))
  assert.ok(!ids().includes('language:python') && ids().includes('language:java'))
  assert.ok(!ids().includes('role:interviewer') && ids().includes('role:viewer'))
  assert.ok(ids().includes('show:notes') && !ids().includes('show:guide'))
  assert.strictEqual(new Set(ids()).size, ids().length)
})

test('everything in the menus of the title bar is in the palette too', () => {
  for (const id of ['people', 'timer-length:30', 'timer-length:up', 'timer-custom', 'swap-roles', 'type:general', 'save-copy', 'summary', 'tips', 'help', 'reset-editor', 'end']) {
    assert.ok(ids().includes(id), id)
  }
})

test('search ranks what was meant first', () => {
  assert.strictEqual(search('run')[0], 'run')
  assert.strictEqual(search('java')[0], 'language:java')
  assert.strictEqual(search('copy')[0], 'copy-link')
  assert.strictEqual(search('cpp')[0], 'language:cpp')
  assert.strictEqual(search('strt tmr')[0], 'timer-start')
  assert.strictEqual(search('  END ')[0], 'end')
  assert.deepStrictEqual(search('zzqx'), [])
  assert.strictEqual(search('').length, buildCommands(ROOM).length)
})

test('shortcuts use the modifier of the platform and nothing extra', () => {
  assert.strictEqual(matchShortcut(press('P', { metaKey: true, shiftKey: true }), true), 'palette')
  assert.strictEqual(matchShortcut(press('Enter', { ctrlKey: true }), false), 'run')
  assert.strictEqual(matchShortcut(press('b', { metaKey: true }), true), 'toggle-side')
  assert.strictEqual(matchShortcut(press('j', { ctrlKey: true }), false), 'toggle-bottom')
  assert.strictEqual(matchShortcut(press('b', { ctrlKey: true }), true), null)
  assert.strictEqual(matchShortcut(press('p', { metaKey: true }), true), null)
  assert.strictEqual(matchShortcut(press('b', { metaKey: true, shiftKey: true }), true), null)
  assert.strictEqual(matchShortcut(press('b'), true), null)
  assert.strictEqual(shortcutLabel('palette', true), '⇧⌘P')
  assert.strictEqual(shortcutLabel('run', false), 'Ctrl+Enter')
  assert.strictEqual(shortcutLabel('summary', true), '')
})
