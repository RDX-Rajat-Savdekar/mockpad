const http = require('http')
const path = require('path')
const { WebSocketServer } = require('ws')
const { setupWSConnection, setPersistence, getYDoc, docs } = require('y-websocket/bin/utils')
const { LeveldbPersistence } = require('y-leveldb')
const Y = require('yjs')
const { createTelemetry } = require('./telemetry')
const { createAi } = require('./ai')
const { createVoice, VOICE_PATH } = require('./voice')

// ── Tunables (aligned for 256MB Fly.io VM limit) ────────────────────────────
const INACTIVITY_TTL = 5 * 60 * 1000       // empty room → delete after 5 min
const HARD_TTL = 90 * 60 * 1000            // absolute max room lifetime (90 min)
const COMPACT_INTERVAL = 20 * 1000         // coalesce LevelDB history while active
const MAX_ROOMS = 40                       // concurrent rooms in memory
const MAX_CONN_PER_ROOM = 8
const MAX_TOTAL_CONN = 80
const HEAP_WARN_MB = 120                   // Aggressive memory cleanup warning limit
const HEAP_CHECK_MS = 30 * 1000
const SWEEP_MS = 60 * 1000
const MAX_TELEMETRY_BYTES = 16 * 1024
const MAX_ENDED_ROOMS = 2000
const REJOIN_BLOCK_MS = Number(process.env.REJOIN_BLOCK_MS) || 15 * 1000 // nobody can reopen a room this soon

const ldb = new LeveldbPersistence('./storage')
const DATA_DIR = process.env.TELEMETRY_DIR || './telemetry-data'
const telemetry = createTelemetry(DATA_DIR)
const voice = createVoice({ dataDir: DATA_DIR })

const ADMIN_PASSKEY = process.env.ADMIN_PASSKEY || 'asdf'

const roomConnections = new Map() // roomName -> Set of ws
const inactivityTimers = new Map()
const hardTimers = new Map()
const compactTimers = new Map()
const roomCreatedAt = new Map()
const terminatedRooms = new Set()
const endedRooms = new Map() // roomName -> when it was ended, oldest first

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
    ldb.flushDocument(docName).catch((err) => {
      telemetry.error('server', 'PersistFlushFailed', 'scheduleCompact')
      console.error(`[persist] flush failed for ${docName}:`, err.message)
    })
  }, COMPACT_INTERVAL)
  compactTimers.set(docName, timer)
}

// Someone who was in a room before it ended still holds its contents, and would put them
// back by reconnecting. `joinedMsAgo` is how long ago they joined, by their own clock.
function wasInEndedRoom(roomName, joinedMsAgo) {
  return Date.now() - Number(joinedMsAgo || NaN) < endedRooms.get(roomName)
}

function rememberEnded(roomName) {
  endedRooms.delete(roomName)
  endedRooms.set(roomName, Date.now())
  if (endedRooms.size > MAX_ENDED_ROOMS) endedRooms.delete(endedRooms.keys().next().value)
}

// `ended` means on purpose or out of time, not just left empty: coming back to a room that
// was only left empty may restore it.
async function deleteRoom(roomName, reason, { ended = false } = {}) {
  if (ended) rememberEnded(roomName)
  terminatedRooms.add(roomName)
  setTimeout(() => terminatedRooms.delete(roomName), REJOIN_BLOCK_MS)

  clearTimeout(inactivityTimers.get(roomName))
  clearTimeout(hardTimers.get(roomName))
  clearTimeout(compactTimers.get(roomName))
  inactivityTimers.delete(roomName)
  hardTimers.delete(roomName)
  compactTimers.delete(roomName)
  roomCreatedAt.delete(roomName)
  ai.forgetRoom(roomName)

  // Remove from tracking first so ws 'close' handlers don't re-arm inactivity timers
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
    await ldb.flushDocument(roomName)
  } catch { /* may not exist */ }
  try {
    await ldb.clearDocument(roomName)
  } catch (err) {
    console.error(`[cleanup] clearDocument failed for ${roomName}:`, err.message)
  }
  console.log(`[cleanup] Room deleted (${reason}): ${roomName} | rooms=${docs.size} conns=${totalConnections()}`)
}

function startHardTimer(roomName) {
  if (hardTimers.has(roomName)) return
  if (!roomCreatedAt.has(roomName)) roomCreatedAt.set(roomName, Date.now())
  const timer = setTimeout(() => deleteRoom(roomName, 'hard TTL', { ended: true }), HARD_TTL)
  hardTimers.set(roomName, timer)
}

function onRoomEmpty(roomName) {
  clearTimeout(inactivityTimers.get(roomName))
  const timer = setTimeout(() => {
    const conns = roomConnections.get(roomName)
    if (!conns || conns.size === 0) deleteRoom(roomName, 'inactivity')
  }, INACTIVITY_TTL)
  inactivityTimers.set(roomName, timer)
}

async function loadRoom(docName, ydoc) {
  const startedAt = performance.now()
  try {
    const persisted = await ldb.getYDoc(docName)
    Y.applyUpdate(ydoc, Y.encodeStateAsUpdate(persisted))
  } catch (err) {
    telemetry.error('server', 'RoomLoadFailed', 'loadRoom')
    console.error(`[persist] load failed for ${docName}:`, err.message)
  }
  telemetry.timing('room_load', performance.now() - startedAt)

  ydoc.on('update', (update) => {
    ldb.storeUpdate(docName, update).catch((err) => {
      telemetry.error('server', 'PersistUpdateFailed', 'loadRoom')
      console.error(`[persist] storeUpdate failed for ${docName}:`, err.message)
    })
    scheduleCompact(docName)
  })
  startHardTimer(docName)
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
  writeState: async (docName) => {
    clearTimeout(compactTimers.get(docName))
    compactTimers.delete(docName)
    try { await ldb.flushDocument(docName) } catch { /* ignore */ }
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
      ok: true,
      rooms: docs.size,
      connections: totalConnections(),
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
    const query = new URL(req.url, `http://${req.headers.host || 'localhost'}`).searchParams.get('passkey')
    if (header !== ADMIN_PASSKEY && query !== ADMIN_PASSKEY) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }))
      return
    }

    if (req.url.startsWith('/api/admin/telemetry')) {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ ok: true, ...telemetry.summary() }))
      return
    }

    if (!req.url.startsWith('/api/admin/status')) { res.writeHead(404); res.end(); return }

    const mem = process.memoryUsage()
    const roomsList = []
    
    for (const [name, doc] of docs.entries()) {
      const conns = roomConnections.get(name)
      const connCount = conns ? conns.size : 0
      const createdAt = roomCreatedAt.get(name) || Date.now()
      const ageMin = Math.round((Date.now() - createdAt) / 60000)
      const inactiveTimer = inactivityTimers.has(name)
      
      roomsList.push({
        roomId: name,
        connections: connCount,
        ageMinutes: ageMin,
        isInactive: inactiveTimer,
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
    req.on('data', chunk => { body += chunk })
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

  if (terminatedRooms.has(roomName) || wasInEndedRoom(roomName, joinedMsAgo)) {
    ws.close(4000, 'room terminated')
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
  telemetry.count('room_joined')
  telemetry.peak('rooms', [...roomConnections.values()].filter((conns) => conns.size > 0).length)
  telemetry.peak('connections', totalConnections())
  clearTimeout(inactivityTimers.get(roomName))

  // Paused, not dropped: the client sends its first sync message immediately.
  ws.pause()
  openRoom(ws, req, roomName)
    .catch((err) => {
      telemetry.error('server', 'RoomOpenFailed', 'openRoom')
      console.error(`[ws] setup failed for ${roomName}:`, err.message)
      ws.close(1011, 'room failed to open')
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

// Sweep: catch empty docs / expired rooms that missed a close event
setInterval(() => {
  const now = Date.now()
  for (const [name, doc] of docs.entries()) {
    const conns = roomConnections.get(name)
    const live = conns ? conns.size : 0
    const created = roomCreatedAt.get(name) || now
    if (live === 0 && doc.conns && doc.conns.size === 0) {
      // Ensure inactivity timer is running
      if (!inactivityTimers.has(name)) onRoomEmpty(name)
    }
    if (now - created >= HARD_TTL) {
      deleteRoom(name, 'sweep hard TTL', { ended: true })
    }
  }
}, SWEEP_MS)

setInterval(() => {
  const mem = process.memoryUsage()
  const heapMb = Math.round(mem.heapUsed / 1024 / 1024)
  const rssMb = Math.round(mem.rss / 1024 / 1024)
  if (heapMb >= HEAP_WARN_MB) {
    console.warn(`[mem] high heap=${heapMb}MB rss=${rssMb}MB rooms=${docs.size} conns=${totalConnections()}`)
    // Under pressure: delete empty rooms immediately
    for (const [name, set] of roomConnections.entries()) {
      if (set.size === 0) deleteRoom(name, 'heap pressure')
    }
    for (const name of docs.keys()) {
      const doc = docs.get(name)
      if (doc && doc.conns && doc.conns.size === 0 && !roomConnections.get(name)?.size) {
        deleteRoom(name, 'heap pressure orphan')
      }
    }
    if (global.gc) {
      try { global.gc() } catch { /* ignore */ }
    }
  }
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
    telemetry.flush()
    process.exit(0)
  })
}

const PORT = process.env.PORT || 1234
server.listen(PORT, () => {
  console.log(`Yjs WebSocket server on :${PORT} | inactivity=${INACTIVITY_TTL / 60000}m hard=${HARD_TTL / 60000}m maxRooms=${MAX_ROOMS}`)
})
