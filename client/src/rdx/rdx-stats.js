/* RDX stats 0.1.0: anonymous visitor numbers for my projects, sent to my own server (project-stats).
   In a project this is a copy. Change it in rdx-ui and run `node sync.mjs`, never here.

     startStats('splitit')     once, when the page loads
     count('click_add_cost')   for anything worth knowing
     <button data-click="add_cost">   the same, without code

   No cookies and no IDs. This browser only remembers the day it was last counted. */

const SERVER = 'https://stats.rajatsavdekar.dev'
const BEAT_MS = 30_000
const PRESENT_MS = 2 * 60_000 // after this long without a key or the mouse, nobody is there

let site = ''
let server = ''
let queue = []

function send() {
  if (!server || !queue.length) return
  // A plain text body needs no permission request first, so it also works while the page closes.
  navigator.sendBeacon?.(`${server}/hit`, JSON.stringify({ site, names: queue.splice(0, 50) }))
}

/** Adds one to a number. Lower case letters, digits and _ only. */
export function count(name) {
  if (server && queue.length < 50) queue.push(name)
}

function source() {
  if (!document.referrer) return 'direct'
  const host = new URL(document.referrer).hostname
  if (/(^|\.)google\./.test(host)) return 'google'
  if (host === 'rajatsavdekar.dev' || host.endsWith('.rajatsavdekar.dev') || host === 'rdx-rajat-savdekar.github.io') return 'mine'
  if (/(^|\.)github\.com$/.test(host)) return 'github'
  if (/(^|\.)(linkedin\.com|lnkd\.in)$/.test(host)) return 'linkedin'
  if (/(^|\.)(x\.com|t\.co|reddit\.com|youtube\.com|instagram\.com|facebook\.com)$/.test(host)) return 'social'
  return 'other'
}

function countVisitor() {
  const key = `rdx-seen-${site}`
  const today = new Date().toISOString().slice(0, 10)
  try {
    const last = localStorage.getItem(key)
    if (last === today) return
    localStorage.setItem(key, today)
    count('visitor')
    if (!last) count('visitor_new')
    count(`from_${source()}`)
  } catch { /* storage is blocked, so this visitor cannot be told from a returning one */ }
}

/** `url` is only for trying it out: a page on this computer sends nothing without it. */
export function startStats(name, { url } = {}) {
  const local = ['localhost', '127.0.0.1', ''].includes(location.hostname)
  if (server || navigator.webdriver || (local && !url)) return
  site = name
  server = url ?? SERVER
  countVisitor()
  count('view')

  let seen = Date.now()
  for (const sign of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']) {
    addEventListener(sign, () => { seen = Date.now() }, { capture: true, passive: true })
  }
  addEventListener('click', (e) => {
    const what = e.isTrusted && e.target.closest?.('[data-click]')?.dataset.click
    if (what) count(`click_${what}`)
  }, true)
  addEventListener('error', (e) => { if (e.error) count('error') })
  addEventListener('unhandledrejection', () => count('error'))
  addEventListener('rdx-tour', (e) => { seen = Date.now(); count(`demo_${e.detail}`) })
  const beat = () => { if (document.visibilityState === 'visible' && Date.now() - seen < PRESENT_MS) count('time') }
  beat()
  setTimeout(send, 2000)
  setInterval(() => { beat(); send() }, BEAT_MS)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') send() })
}
