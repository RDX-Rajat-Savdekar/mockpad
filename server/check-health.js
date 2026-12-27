// Run after a deploy. Exits with 1 unless a freshly started server answers and stays up.
//   node check-health.js [url]
const url = process.argv[2] || 'http://127.0.0.1:1234/health'
const START_LIMIT_MS = 30_000
const STAY_UP_MS = 8_000 // pm2 calls a process that crashes at once "online"
const FRESH_SEC = 90

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function uptime() {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) })
    return res.ok ? (await res.json()).uptimeSec : null
  } catch {
    return null
  }
}

async function main() {
  const deadline = Date.now() + START_LIMIT_MS
  let first = await uptime()
  while (first === null && Date.now() < deadline) {
    await wait(1000)
    first = await uptime()
  }
  if (first === null) return 'The server did not answer.'
  if (first > FRESH_SEC) return 'The old server is still running.'
  await wait(STAY_UP_MS)
  const second = await uptime()
  if (second === null || second < first + STAY_UP_MS / 1000 - 2) return 'The server started, then stopped or restarted.'
  return null
}

main().then((problem) => {
  console.log(problem ? `${problem} Look at "pm2 logs mockpad" on the server.` : 'The new server is up.')
  process.exitCode = problem ? 1 : 0
})
