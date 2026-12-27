/* global send */
const setTimer = self.setTimeout.bind(self)

// Close to how Node prints values, which is what people expect from console.log.
function format(value, nested = false, parents = []) {
  if (typeof value === 'string') return nested ? `'${value}'` : value
  if (typeof value === 'bigint') return `${value}n`
  if (typeof value === 'function') return `[Function: ${value.name || 'anonymous'}]`
  if (value === null || typeof value !== 'object') return Object.is(value, -0) ? '-0' : String(value)
  if (value instanceof Error) return value.stack || String(value)
  if (value instanceof Date) return value.toISOString()
  if (value instanceof RegExp) return String(value)
  if (parents.includes(value)) return '[Circular]'

  const inner = (v) => format(v, true, [...parents, value])
  const list = (items, open, close) => {
    if (items.length === 0) return `${open}${close}`
    const line = `${open} ${items.join(', ')} ${close}`
    if (line.length <= 76 && !line.includes('\n')) return line
    return `${open}\n${items.map((item) => `  ${item.replace(/\n/g, '\n  ')}`).join(',\n')}\n${close}`
  }
  const name = value.constructor?.name ?? '[Object: null prototype]'
  if (Array.isArray(value)) return list(Array.from(value, inner), '[', ']')
  if (ArrayBuffer.isView(value) && value.length >= 0) return list(Array.from(value, inner), `${name}(${value.length}) [`, ']')
  if (value instanceof Set) return list([...value].map(inner), `Set(${value.size}) {`, '}')
  if (value instanceof Map) {
    return list([...value].map(([k, v]) => `${inner(k)} => ${inner(v)}`), `Map(${value.size}) {`, '}')
  }
  const entries = Object.entries(value).map(([k, v]) => `${/^[\w$]+$/.test(k) ? k : `'${k}'`}: ${inner(v)}`)
  return list(entries, name === 'Object' ? '{' : `${name} {`, '}')
}

const print = (...values) => send({ out: `${values.map((v) => format(v)).join(' ')}\n` })
for (const method of ['log', 'info', 'debug', 'warn', 'error', 'table']) console[method] = print

// A worker never says it is idle, so count timers: the run is over when none are left.
// The second wait lets an unhandled rejection be reported first.
const timers = new Set()
const finishIfIdle = () => setTimer(() => setTimer(() => timers.size === 0 && send({ done: true })))
for (const [set, clear, repeats] of [['setTimeout', 'clearTimeout', false], ['setInterval', 'clearInterval', true]]) {
  const nativeSet = self[set].bind(self)
  const nativeClear = self[clear].bind(self)
  self[set] = (callback, delay, ...args) => {
    const id = nativeSet(() => {
      if (!repeats) timers.delete(id)
      finishIfIdle()
      callback(...args)
    }, delay)
    timers.add(id)
    return id
  }
  self[clear] = (id) => {
    nativeClear(id)
    timers.delete(id)
    finishIfIdle()
  }
}

function fail(text) {
  send({ out: `${text}\n` })
  send({ done: true })
}
self.addEventListener('error', (e) => {
  e.preventDefault()
  // Syntax errors have no line number in their stack, only on the event.
  const isSyntaxError = e.error instanceof SyntaxError && e.filename === roomCodeUrl
  fail(isSyntaxError
    ? `main.js:${e.lineno}\n${String(e.error).replace(/Failed to execute.*?: /, '')}`
    : cleanStack(e.error))
})
self.addEventListener('unhandledrejection', (e) => {
  e.preventDefault()
  fail(`Uncaught (in promise) ${cleanStack(e.reason)}`)
})

let roomCodeUrl
// Drop this file's frames and give the room code's a readable name.
function cleanStack(error) {
  return format(error).split('\n')
    .filter((line) => !line.includes('data:text/javascript'))
    .join('\n').replaceAll(roomCodeUrl, 'main.js')
}

self.addEventListener('message', ({ data: { code } }) => {
  send({ started: true })
  roomCodeUrl = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
  finishIfIdle()
  self.importScripts(roomCodeUrl)
}, { once: true })
send({ ready: true })
