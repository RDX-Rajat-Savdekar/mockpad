const fs = require('fs')
const http = require('http')
const path = require('path')
const { WebSocketServer } = require('ws')
const { setupWSConnection, setPersistence, getYDoc, docs } = require('y-websocket/bin/utils')
const { LeveldbPersistence } = require('y-leveldb')
const Y = require('yjs')
const { createRoomSessions } = require('./roomSessions')
const { createRoomStore, dropWaiting, RoomTooLarge } = require('./roomStore')
const { startWatchdog } = require('./watchdog')
const { createTelemetry } = require('./telemetry')
const { createAi } = require('./ai')
const { createEndedRooms } = require('./endedRooms')
const { createInterviews, INTERVIEW_PATH } = require('./interview')
const { createVoice, VOICE_PATH } = require('./voice')

// ── Tunables (aligned for 256MB Fly.io VM limit) ────────────────────────────
const KEEP_MS = Number(process.env.ROOM_KEEP_MS) || 24 * 60 * 60 * 1000 // unused room → deleted
const COMPACT_INTERVAL = 20 * 1000         // coalesce LevelDB history while active
const MAX_ROOMS = 40                       // concurrent rooms in memory
const MAX_CONN_PER_ROOM = 8
const MAX_TOTAL_CONN = 80
const HEAP_WARN_MB = 120
const HEAP_CHECK_MS = Number(process.env.HEAP_CHECK_MS) || 30 * 1000
const SWEEP_MS = Number(process.env.SWEEP_MS) || 60 * 1000
const MAX_ROOM_BYTES = Number(process.env.MAX_ROOM_BYTES) || 10 * 1024 * 1024 // without what was overwritten; a larger one is not opened
const MAX_WAITING_BYTES = 256 * 1024 // changes that build on a missing one
const STUCK_MS = Number(process.env.STUCK_MS) || 30 * 1000 // frozen this long → started again
const MIN_FREE_BYTES = Number(process.env.MIN_FREE_BYTES) || 50 * 1024 * 1024
const REPAIR_AFTER_MS = Number(process.env.REPAIR_AFTER_MS) || 10 * 60 * 1000 // so it can never restart in a loop
const MAX_TELEMETRY_BYTES = 16 * 1024
const MAX_END_ROOM_BYTES = 4 * 1024
const REJOIN_BLOCK_MS = Number(process.env.REJOIN_BLOCK_MS) || 15 * 1000 // nobody can reopen a room this soon

const ldb = new LeveldbPersistence('./storage')
const store = createRoomStore(ldb, { maxBytes: MAX_ROOM_BYTES })
const DATA_DIR = process.env.TELEMETRY_DIR || './telemetry-data'
const telemetry = createTelemetry(DATA_DIR)
const voice = createVoice({ dataDir: DATA_DIR })
const interviews = createInterviews({ dataDir: DATA_DIR, onFinish: telemetry.session })
const roomSessions = createRoomSessions({ record: telemetry.session })

const ADMIN_PASSKEY = process.env.ADMIN_PASSKEY || 'asdf'

const roomConnections = new Map() // roomName -> Set of ws
const compactTimers = new Map()
const roomOpenedAt = new Map() // rooms in memory only
const roomUsedAt = new Map() // rooms in memory only; the stored ones have it in LevelDB
const terminatedRooms = new Set()
const missedUpdate = new Set() // rooms with a change that could not be stored
const clearing = new Set() // unused rooms being deleted right now
const endedRooms = createEndedRooms(path.join(DATA_DIR, 'ended-rooms.json'))

const ai = createAi({
  env: process.env,
  isRoomOpen: (roomName) => Boolean(roomConnections.get(roomName)?.size),
  usageFile: path.join(DATA_DIR, 'ai-usage.json'),
})

function totalConnections() {
  let n = 0
  for (const set of roomConnections.values()) n += set.size
  return n
}

function scheduleCompact(docName) {
  if (compactTimers.has(docName)) return // Throttled: do not reschedule if already queued
  const timer = setTimeout(() => {
    compactTimers.delete(docName)
    storeUsedAt(docName)
    store.compact(docName).catch((err) => {
      telemetry.error('server', 'PersistFlushFailed', 'scheduleCompact')
      console.error(`[persist] flush failed for ${docName}:`, err.message)
    })
  }, COMPACT_INTERVAL)
  compactTimers.set(docName, timer)
}

function storeUsedAt(roomName) {
  return ldb.setMeta(roomName, 'usedAt', roomUsedAt.get(roomName) ?? Date.now()).catch((err) => {
    telemetry.error('server', 'PersistMetaFailed', 'storeUsedAt')
    console.error(`[persist] setMeta failed for ${roomName}:`, err.message)
  })
}

// `ended` means on purpose, or left open and untouched for too long: people who were in it
// are told so and cannot bring it back. An unused room is only cleared to save space.
async function deleteRoom(roomName, reason, { ended = false } = {}) {
  // Only real rooms, so requests with made-up names cannot fill the list.
  const real = roomOpenedAt.has(roomName) || await ldb.getMeta(roomName, 'usedAt').catch(() => undefined)
  if (ended && real) endedRooms.add(roomName)
  if (ended) {
    terminatedRooms.add(roomName)
    setTimeout(() => terminatedRooms.delete(roomName), REJOIN_BLOCK_MS)
  }

  roomSessions.finish(roomName, docs.get(roomName))
  clearTimeout(compactTimers.get(roomName))
  compactTimers.delete(roomName)
  missedUpdate.delete(roomName)
  roomOpenedAt.delete(roomName)
  roomUsedAt.delete(roomName)
  ai.forgetRoom(roomName)

  // Remove from tracking first, so the 'close' handlers do not store the room as just used
  const conns = roomConnections.get(roomName)
  roomConnections.delete(roomName)

  if (conns) {
    for (const ws of [...conns]) {
      try { ws.close(4000, 'room terminated') } catch { /* ignore */ }
    }
  }

  const doc = docs.get(roomName)
  if (doc) {
    try { doc.destroy() } catch { /* ignore */ }
    docs.delete(roomName)
  }

  try {
    await ldb.clearDocument(roomName)
  } catch (err) {
    console.error(`[cleanup] clearDocument failed for ${roomName}:`, err.message)
  }
  console.log(`[cleanup] Room deleted (${reason}): ${roomName} | rooms=${docs.size} conns=${totalConnections()}`)
}

// y-websocket drops the document from memory, after writeState. It stays on disk.
function onRoomEmpty(roomName) {
  roomSessions.empty(roomName, docs.get(roomName))
  roomConnections.delete(roomName)
  roomOpenedAt.delete(roomName)
  roomUsedAt.delete(roomName)
}

async function loadRoom(docName, ydoc) {
  const startedAt = performance.now()
  try {
    await store.load(docName, ydoc)
  } catch (err) {
    telemetry.error('server', err instanceof RoomTooLarge ? 'RoomTooLarge' : 'RoomLoadFailed', 'loadRoom')
    // Opened blank, it would be stored that way. The next person to come tries again.
    if (docs.get(docName) === ydoc) docs.delete(docName)
    ydoc.destroy()
    throw err
  }
  telemetry.timing('room_load', performance.now() - startedAt)
  // Someone is back, which has to count even if the server stops before they leave.
  if (ydoc.store.clients.size) storeUsedAt(docName)

  ydoc.on('update', (update) => {
    roomUsedAt.set(docName, Date.now())
    // Later changes are unreadable without this one, so after a failure all of it is stored.
    const whole = missedUpdate.delete(docName) ? Y.encodeStateAsUpdate(ydoc) : update
    store.add(docName, whole).catch((err) => {
      missedUpdate.add(docName)
      telemetry.error('server', 'PersistUpdateFailed', 'loadRoom')
      console.error(`[persist] could not store a change in ${docName}:`, err.message)
    })
    scheduleCompact(docName)
  })
}

// Attaches a socket once the room's saved state is in memory, so a client's
// first sync already contains it.
async function openRoom(ws, req, roomName) {
  let doc
  do {
    doc = getYDoc(roomName)
    await doc.whenLoaded
  } while (docs.get(roomName) !== doc && ws.readyState === ws.OPEN)
  if (ws.readyState === ws.OPEN) setupWSConnection(ws, req, { docName: roomName })
}

setPersistence({
  provider: ldb,
  bindState: (docName, ydoc) => {
    // Connections wait for this promise (see openRoom). If a client wrote before
    // the update listener existed, that write was never stored, and every later
    // update from the same client depended on it, so the room reloaded blank.
    ydoc.whenLoaded = loadRoom(docName, ydoc)
  },
  // Must return a Promise — y-websocket always calls .then()
  writeState: async (docName, ydoc) => {
    if (docs.get(docName) !== ydoc) return // deleted, so nothing may be written again
    clearTimeout(compactTimers.get(docName))
    compactTimers.delete(docName)
    if (ydoc.store.clients.size) storeUsedAt(docName)
    try {
      if (missedUpdate.delete(docName)) await store.add(docName, Y.encodeStateAsUpdate(ydoc))
      await store.compact(docName)
    } catch { /* the changes are still stored one by one */ }
  },
})

function receiveTelemetry(req, res) {
  let body = ''
  req.on('data', (chunk) => {
    body += chunk
    if (body.length > MAX_TELEMETRY_BYTES) req.destroy()
  })
  req.on('end', () => {
    let payload
    try { payload = JSON.parse(body) } catch { res.writeHead(400); res.end(); return }
    res.writeHead(telemetry.ingestClient(payload) ? 204 : 429)
    res.end()
  })
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-passkey')

  if (ai.handle(req, res)) return

  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return }

  if (req.method === 'GET' && (req.url === '/' || req.url === '/health')) {
    const mem = process.memoryUsage()
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({
      ok: !store.failing, // the alert looks at this
      rooms: docs.size,
      connections: totalConnections(),
      interviews: interviews.live(),
      heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
      rssMb: Math.round(mem.rss / 1024 / 1024),
      uptimeSec: Math.round(process.uptime()),
    }))
    return
  }

  if (req.method === 'POST' && req.url === '/telemetry') {
    receiveTelemetry(req, res)
    return
  }

  if (req.method === 'GET' && req.url.startsWith('/api/admin/')) {
    const header = req.headers['x-passkey']
    const url = new URL(req.url, 'http://localhost')
    const query = url.searchParams.get('passkey')
    if (header !== ADMIN_PASSKEY && query !== ADMIN_PASSKEY) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }))
      return
    }

    if (req.url.startsWith('/api/admin/telemetry')) {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ ok: true, ...telemetry.summary(url.searchParams.has('all') ? 90 : 30) }))
      return
    }

    if (!req.url.startsWith('/api/admin/status')) { res.writeHead(404); res.end(); return }

    const mem = process.memoryUsage()
    const roomsList = []
    
    for (const [name, doc] of docs.entries()) {
      const conns = roomConnections.get(name)
      const connCount = conns ? conns.size : 0
      const openedAt = roomOpenedAt.get(name) || Date.now()
      const ageMin = Math.round((Date.now() - openedAt) / 60000)

      roomsList.push({
        roomId: name,
        connections: connCount,
        ageMinutes: ageMin,
        isInactive: connCount === 0,
      })
    }

    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({
      ok: true,
      system: {
        heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
        rssMb: Math.round(mem.rss / 1024 / 1024),
        uptimeSec: Math.round(process.uptime()),
        totalConnections: totalConnections(),
      },
      rooms: roomsList,
    }))
    return
  }

  if (req.method === 'POST' && req.url === '/end-room') {
    let body = ''
    req.on('data', (chunk) => {
      body += chunk
      if (body.length > MAX_END_ROOM_BYTES) req.destroy()
    })
    req.on('end', async () => {
      try {
        const { roomId } = JSON.parse(body)
        if (!roomId) { res.writeHead(400); res.end('Missing roomId'); return }
        await deleteRoom(roomId, 'manual end-room', { ended: true })
        res.writeHead(200); res.end('ok')
      } catch (e) {
        res.writeHead(500); res.end('error')
      }
    })
    return
  }

  res.writeHead(404); res.end()
})

const wss = new WebSocketServer({
  server,
  // Drop giant whiteboard/code payloads that can OOM the process
  maxPayload: 2 * 1024 * 1024,
})

wss.on('connection', (ws, req) => {
  // Cannot be a room: the slash in a room name arrives as %2F.
  if (req.url === VOICE_PATH) {
    voice.connect(ws, req)
    return
  }
  if (req.url === INTERVIEW_PATH) {
    interviews.connect(ws, req)
    return
  }

  let roomName
  let joinedMsAgo
  try {
    const [path, query] = (req.url || '/').slice(1).split('?')
    roomName = decodeURIComponent(path || 'default')
    joinedMsAgo = new URLSearchParams(query).get('joinedMsAgo')
  } catch {
    ws.close(1008, 'invalid room name')
    return
  }

  if (terminatedRooms.has(roomName) || endedRooms.includes(roomName, joinedMsAgo)) {
    ws.close(4000, 'room terminated')
    return
  }

  if (clearing.has(roomName)) {
    ws.close(1013, 'try again') // the client does, a moment later
    return
  }

  if (totalConnections() >= MAX_TOTAL_CONN) {
    telemetry.count('join_rejected')
    ws.close(1013, 'server at capacity')
    return
  }

  const existing = roomConnections.get(roomName)
  if (existing && existing.size >= MAX_CONN_PER_ROOM) {
    telemetry.count('join_rejected')
    ws.close(1013, 'room at capacity')
    return
  }

  // New room while at room cap → reject (existing rooms can still accept peers)
  if (!existing && !docs.has(roomName) && docs.size >= MAX_ROOMS) {
    telemetry.count('join_rejected')
    ws.close(1013, 'too many rooms')
    return
  }

  if (!existing && !docs.has(roomName)) telemetry.count('room_opened')
  if (!roomConnections.has(roomName)) roomConnections.set(roomName, new Set())
  roomConnections.get(roomName).add(ws)
  if (!roomOpenedAt.has(roomName)) roomOpenedAt.set(roomName, Date.now())
  roomUsedAt.set(roomName, Date.now())
  telemetry.count('room_joined')
  roomSessions.join(roomName, roomConnections.get(roomName).size)
  telemetry.peak('rooms', [...roomConnections.values()].filter((conns) => conns.size > 0).length)
  telemetry.peak('connections', totalConnections())

  // Paused, not dropped: the client sends its first sync message immediately.
  ws.pause()
  openRoom(ws, req, roomName)
    .catch((err) => {
      telemetry.error('server', 'RoomOpenFailed', 'openRoom')
      console.error(`[ws] setup failed for ${roomName}:`, err.message)
      // 1009 makes the page say so and stop trying.
      if (err instanceof RoomTooLarge) ws.close(1009, 'room too large')
      else ws.close(1011, 'room failed to open')
    })
    .finally(() => ws.resume())

  ws.on('close', () => {
    const conns = roomConnections.get(roomName)
    if (conns) {
      conns.delete(ws)
      if (conns.size === 0) onRoomEmpty(roomName)
    }
  })

  ws.on('error', (err) => {
    console.error(`[ws] error in ${roomName}:`, err.message)
  })
})

// Rooms in memory. One with people in it is never cut off while anyone changes anything.
setInterval(() => {
  for (const [name, doc] of docs.entries()) {
    if (roomConnections.get(name)?.size) {
      if (Date.now() - roomUsedAt.get(name) >= KEEP_MS) deleteRoom(name, 'left open', { ended: true })
    } else if (doc.conns.size === 0) { // someone left before their room had loaded
      doc.destroy()
      docs.delete(name)
    }
  }
}, SWEEP_MS)

// Rooms on disk, including those from before a restart.
async function clearUnusedRooms() {
  for (const name of await ldb.getAllDocNames()) {
    if (docs.has(name) || roomConnections.has(name)) continue
    const usedAt = await ldb.getMeta(name, 'usedAt')
    if (docs.has(name) || roomConnections.has(name)) continue // someone came back meanwhile
    if (!usedAt) await storeUsedAt(name)
    else if (Date.now() - usedAt >= KEEP_MS) {
      clearing.add(name)
      try { await deleteRoom(name, 'unused') } finally { clearing.delete(name) }
    }
  }
}

function sweepStored() {
  clearUnusedRooms().catch((err) => {
    telemetry.error('server', 'SweepFailed', 'clearUnusedRooms')
    console.error('[cleanup] could not look for unused rooms:', err.message)
  }).finally(() => setTimeout(sweepStored, SWEEP_MS * 10))
}

// Opening the storage again is what makes it work after a full disk, and everybody still in
// a room sends its contents again.
function repairStorage() {
  if (!store.failing || process.uptime() * 1000 < REPAIR_AFTER_MS) return
  const { bavail, bsize } = fs.statfsSync('.')
  if (bavail * bsize < MIN_FREE_BYTES) return
  telemetry.error('server', 'StorageRestart', 'repairStorage')
  console.error('[persist] rooms could not be saved, and there is space now: starting again')
  process.kill(process.pid, 'SIGTERM')
}
setInterval(repairStorage, HEAP_CHECK_MS)

setInterval(() => {
  for (const [name, doc] of docs.entries()) {
    if ((doc.store.pendingStructs?.update.length ?? 0) < MAX_WAITING_BYTES) continue
    console.warn(`[room] dropped ${dropWaiting(doc)} unreadable bytes in ${name}`)
    telemetry.error('server', 'RoomIncomplete', 'dropWaiting')
  }
  const mem = process.memoryUsage()
  const heapMb = Math.round(mem.heapUsed / 1024 / 1024)
  if (heapMb < HEAP_WARN_MB) return
  console.warn(`[mem] high heap=${heapMb}MB rss=${Math.round(mem.rss / 1024 / 1024)}MB rooms=${docs.size} conns=${totalConnections()}`)
  global.gc?.()
}, HEAP_CHECK_MS)

process.on('uncaughtException', (err) => {
  telemetry.error('server', err.name || 'Error', 'uncaughtException')
  console.error('[fatal] uncaughtException:', err)
})
process.on('unhandledRejection', (err) => {
  telemetry.error('server', err?.name || 'Error', 'unhandledRejection')
  console.error('[fatal] unhandledRejection:', err)
})

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    // Whatever goes wrong here, the server has to stop.
    for (const step of [interviews.saveAll, () => roomSessions.finishAll(docs), telemetry.flush]) {
      try { step() } catch (err) { console.error('[stop]', err.message) }
    }
    process.exit(0)
  })
}

startWatchdog({
  stuckMs: STUCK_MS,
  noteFile: path.join(DATA_DIR, 'frozen.txt'),
  onFrozen: () => {
    telemetry.error('server', 'Frozen', 'watchdog')
    console.error('[watchdog] the server froze and was started again')
  },
})

// Without its port or its storage the server is of no use to anyone, and only looks alive.
// pm2 starts it again, which helps if another process was still holding on to them.
function giveUp(name, err) {
  telemetry.error('server', name, 'start')
  console.error(`[fatal] ${name}:`, err.cause?.message ?? err.message)
  // Interviews that were picked up again wait for the next start.
  for (const step of [interviews.saveAll, telemetry.flush]) {
    try { step() } catch (error) { console.error('[stop]', error.message) }
  }
  process.exit(1)
}

const PORT = process.env.PORT || 1234
wss.on('error', (err) => { // ws passes on the errors of the HTTP server
  if (!server.listening) giveUp('ListenFailed', err)
  console.error('[ws] server error:', err.message)
})
store.open().then(() => {
  sweepStored()
  server.listen(PORT, () => {
    console.log(`Yjs WebSocket server on :${PORT} | unused rooms kept=${KEEP_MS / 3600000}h maxRooms=${MAX_ROOMS}`)
  })
}, (err) => giveUp('StorageFailed', err))
