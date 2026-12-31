import { keysWithPrefix, readJson, readText, writeJson, writeText } from './browserStore.js'

// MockPad's first address was mockpad-kappa.vercel.app. Links to it still work: it sends
// people to the same page here, along with what this browser had saved, which no other
// address can read. The data travels after the # so it never reaches a server.
// A link that already carries such data was made by somebody else, so that part is dropped.
export const OLD_ORIGIN = 'https://mockpad-kappa.vercel.app'
export const NEW_ORIGIN = 'https://mockpad.rajatsavdekar.dev'
const MARK = '#moved='
const DONE_KEY = 'mockpad-moved-in'
const MAX_LINK = 900_000 // browsers cut or refuse much longer addresses
const PROBE_MS = 2500

async function through(stream, bytes) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer())
}

export async function pack(entries) {
  const bytes = await through(new CompressionStream('gzip'), new TextEncoder().encode(JSON.stringify(entries)))
  let text = ''
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(text).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

export async function unpack(text) {
  const bytes = Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
  return JSON.parse(new TextDecoder().decode(await through(new DecompressionStream('gzip'), bytes)))
}

const savedHere = () => keysWithPrefix('mockpad-').map((key) => [key, readText(key)])

// On the old address: the address to go to, or null to stay, which is right while the new
// one does not answer and when there is too much saved to bring along.
export async function whereTo({ pathname, search, hash }, probe = fetch) {
  try {
    const there = await probe(`${NEW_ORIGIN}/moved.json`, { signal: AbortSignal.timeout(PROBE_MS), cache: 'no-store' })
    if (!there.ok || (await there.json()).app !== 'mockpad') return null
    const entries = savedHere()
    const next = `${NEW_ORIGIN}${pathname}${search}${entries.length ? MARK + await pack(entries) : hash.startsWith(MARK) ? '' : hash}`
    return next.length > MAX_LINK ? null : next
  } catch {
    return null
  }
}

// On the new address: keeps what came along. Only once, so that something deleted here does
// not come back with the next old link, and only from the old address itself.
export async function moveIn(hash, referrer) {
  if (!hash.startsWith(MARK)) return
  if (!referrer.startsWith(`${OLD_ORIGIN}/`) || readText(DONE_KEY)) return
  try {
    let problem = null
    for (const [key, text] of await unpack(hash.slice(MARK.length))) {
      if (typeof key !== 'string' || typeof text !== 'string' || !key.startsWith('mockpad-')) continue
      if (readText(key) === null) problem = writeText(key, text) ?? problem
      else if (key === 'mockpad-stories') problem = addStories(text) ?? problem
    }
    if (!problem) writeText(DONE_KEY, String(Date.now()))
  } catch (error) {
    console.error('Could not bring along what was saved at the old address', error)
  }
}

// The one list that may already have been started here.
function addStories(text) {
  const { value: here } = readJson('mockpad-stories')
  const old = JSON.parse(text)
  if (!Array.isArray(here) || !Array.isArray(old)) return null
  const known = new Set(here.map((story) => story?.id))
  return writeJson('mockpad-stories', [...here, ...old.filter((story) => !known.has(story?.id))])
}

// Before anything is drawn. True when the page is about to be left.
export async function settleAddress() {
  if (location.origin === OLD_ORIGIN) {
    const next = await whereTo(location)
    if (next) location.replace(next)
    return Boolean(next)
  }
  if (location.hash.startsWith(MARK)) {
    const { hash, pathname, search } = location
    history.replaceState(null, '', pathname + search)
    await moveIn(hash, document.referrer)
  }
  return false
}
