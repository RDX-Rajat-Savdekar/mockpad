import { test } from 'node:test'
import assert from 'node:assert'

globalThis.window = { location: { origin: 'https://mockpad.test' } }
const { parseRoomInput } = await import('../src/utils/roomLink.js')

test('accepts IDs and room links, keeping the room settings', () => {
  assert.strictEqual(parseRoomInput(' abc-123 '), '/room/abc-123')
  assert.strictEqual(parseRoomInput('https://x.dev/room/abc?lang=java&type=behavioral&other=1'), '/room/abc?lang=java&type=behavioral')
  assert.strictEqual(parseRoomInput('mockpad.dev/room/abc/'), '/room/abc')
})

test('refuses anything that is not a room', () => {
  for (const bad of ['', '..', 'https://x.dev/', 'https://x.dev/other/abc', '%E0%A4%A', 'javascript:alert(1)']) {
    assert.strictEqual(parseRoomInput(bad), null, bad)
  }
})
