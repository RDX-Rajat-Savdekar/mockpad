import { test } from 'node:test'
import assert from 'node:assert'
import { asColor, asNote, asRoles, asText, claimRole, withClaim } from '../src/utils/sharedValues.js'
import { isDrawable } from '../src/utils/whiteboardSync.js'

const present = (...ids) => new Set(ids)

test('the first two people become interviewer and interviewee, then viewers', () => {
  assert.strictEqual(claimRole({}, present()), 'interviewer')
  assert.strictEqual(claimRole({ a: 'interviewer' }, present('a')), 'interviewee')
  assert.strictEqual(claimRole({ a: 'interviewer', b: 'interviewee' }, present('a', 'b')), 'viewer')
})

test('a candidate who arrives while the interviewer is away never becomes interviewer', () => {
  assert.strictEqual(claimRole({ a: 'interviewer' }, present()), 'interviewee')
  assert.strictEqual(claimRole({ a: 'interviewer', b: 'interviewee' }, present()), 'interviewee')
})

test('the interviewer keeps the role in a new tab, but only once', () => {
  assert.strictEqual(claimRole({ a: 'interviewer', b: 'interviewee' }, present('b'), 'a'), 'interviewer')
  assert.strictEqual(claimRole({ a: 'interviewer' }, present('a'), 'a'), 'interviewee')
  assert.strictEqual(claimRole({ a: 'interviewee', b: 'interviewer' }, present(), 'a'), 'interviewee')
})

test('wrong shared values become safe ones', () => {
  assert.strictEqual(asText({}, 'x'), 'x')
  assert.strictEqual(asColor('url(http://evil.test)'), '#888888')
  assert.strictEqual(asColor('#12abEF'), '#12abEF')
  assert.deepStrictEqual(asRoles(['a']), {})
  assert.strictEqual(asNote(null), null)
  assert.deepStrictEqual(asNote({ name: {}, role: 5, text: [] }), { name: 'Anonymous', role: 'viewer', text: '' })
})

test('only complete whiteboard elements are drawn', () => {
  const box = { id: 'a', type: 'rectangle', x: 1, y: 2, width: 3, height: 4, angle: 0, version: 1, versionNonce: 1, groupIds: [], boundElements: null }
  assert.ok(isDrawable(box, 'a'))
  assert.ok(isDrawable({ ...box, type: 'arrow', points: [[0, 0], [5, 5]] }, 'a'))
  for (const bad of [null, 'x', {}, { ...box, id: 'b' }, { ...box, x: null }, { ...box, type: 'nope' }, { ...box, groupIds: null },
    { ...box, type: 'arrow' }, { ...box, type: 'freedraw', points: [null] }, { ...box, type: 'text', text: {} }, { ...box, type: 'line', points: [] }, { ...box, type: 'frame', name: {} }]) {
    assert.ok(!isDrawable(bad, 'a'), JSON.stringify(bad))
  }
})

test('claiming always leaves an entry for the person claiming', () => {
  assert.deepStrictEqual(withClaim({}, 'a', present('a'), 'a'), { a: 'interviewer' })
  assert.deepStrictEqual(withClaim({ old: 'interviewer', b: 'interviewee' }, 'a', present('a', 'b'), 'old'), { b: 'interviewee', a: 'interviewer' })
})
