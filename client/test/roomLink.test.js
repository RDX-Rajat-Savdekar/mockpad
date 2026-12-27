import { test } from 'node:test'
import assert from 'node:assert'

globalThis.window = { location: { origin: 'https://mockpad.test', host: 'mockpad.test' } }
const { parseRoomInput } = await import('../src/utils/roomLink.js')

test('accepts IDs and room links, keeping the room settings', () => {
  assert.strictEqual(parseRoomInput(' abc-123 '), '/room/abc-123')
  assert.strictEqual(parseRoomInput('https://mockpad.test/room/abc?lang=java&type=behavioral&round=behavioral&other=1'), '/room/abc?lang=java&type=behavioral&round=behavioral')
  assert.strictEqual(parseRoomInput('mockpad.test/room/abc/'), '/room/abc')
  assert.strictEqual(parseRoomInput('http://mockpad.test/room/abc'), '/room/abc')
})

test('refuses anything that is not a room', () => {
  for (const bad of ['', '..', 'https://mockpad.test/', 'https://mockpad.test/other/abc', 'https://evil.test/room/abc', 'evil.test/room/abc', '%E0%A4%A', 'javascript:alert(1)', 'ftp://mockpad.test/room/abc']) {
    assert.strictEqual(parseRoomInput(bad), null, bad)
  }
})
