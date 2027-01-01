import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8')

test('every button that is counted is known to the server and has a name on the admin page', () => {
  const src = new URL('../src/', import.meta.url)
  const names = new Set(fs.readdirSync(src, { recursive: true }).filter((file) => file.endsWith('.jsx'))
    .flatMap((file) => [...fs.readFileSync(new URL(file, src), 'utf8').matchAll(/data-click="(\w+)"/g)].map((m) => m[1])))
  assert.equal(names.size, 16)
  const server = read('../../server/telemetry.js')
  const admin = read('../src/components/TelemetryPanel.jsx')
  for (const name of names) {
    assert.ok(server.includes(`'${name}'`), `${name} on the server`)
    assert.ok(admin.includes(` ${name}: '`), `${name} on the admin page`)
  }
})
