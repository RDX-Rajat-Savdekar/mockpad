import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fakeStorage } from './helpers.js'
import { loadPage } from '../src/utils/loadPage.js'

const gone = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module'))

test('a page whose files are gone is loaded again once, then shows the error', async () => {
  fakeStorage()
  const storage = localStorage
  let reloads = 0
  const reload = () => { reloads++ }
  assert.equal(await loadPage(async () => 'page', { storage, reload }), 'page')
  loadPage(gone, { storage, reload })
  await new Promise((resolve) => setTimeout(resolve))
  assert.equal(reloads, 1)
  await assert.rejects(loadPage(gone, { storage, reload }), TypeError)
  assert.equal(reloads, 1)
})

test('without storage it cannot tell a second time, so it never reloads', async () => {
  fakeStorage({ blocked: true })
  await assert.rejects(loadPage(gone, { storage: localStorage, reload: assert.fail }), TypeError)
})
