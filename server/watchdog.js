const fs = require('fs')
const { Worker, isMainThread, workerData } = require('worker_threads')

const BEAT_MS = 1000

/**
 * pm2 starts the server again when it stops, but a frozen one never stops. This thread
 * ends it after `stuckMs` without a sign of life, and leaves a note for the next start.
 */
function startWatchdog({ stuckMs, noteFile, onFrozen }) {
  if (fs.existsSync(noteFile)) {
    fs.rmSync(noteFile, { force: true })
    onFrozen()
  }
  const beats = new Int32Array(new SharedArrayBuffer(4))
  setInterval(() => Atomics.add(beats, 0, 1), BEAT_MS).unref()
  const worker = new Worker(__filename, { workerData: { beats, stuckMs, noteFile }, resourceLimits: { maxOldGenerationSizeMb: 8 } })
  worker.on('error', (err) => console.error('[watchdog] stopped:', err.message))
  worker.unref()
}

if (!isMainThread && workerData?.beats) {
  const { beats, stuckMs, noteFile } = workerData
  let seen = -1
  let quiet = 0
  setInterval(() => {
    const now = Atomics.load(beats, 0)
    quiet = now === seen ? quiet + BEAT_MS : 0
    seen = now
    if (quiet < stuckMs) return
    try { fs.writeFileSync(noteFile, new Date().toISOString()) } catch { /* ending it matters more */ }
    process.kill(process.pid, 'SIGKILL')
  }, BEAT_MS)
}

module.exports = { startWatchdog }
