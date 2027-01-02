/* RDX swarm 0.2.0: a few named pointers build the page, then it is exactly as before.
   In a project this is a copy. Change it in rdx-ui and run `node sync.mjs`, never here.
   The idea comes from califa's Swarm site. This is separate code and shares nothing with it.

   await swarm(['h1', '.card', '.card p', '.card button'])

   Only what is on screen is built. An element inside another one waits for it.
   It never changes the page's content, only how it is shown, so it is safe with React.
   A key, a press or a wheel turn ends it at once. People who asked for less motion never see it. */

const CREW = [['Layout', '--rdx-accent'], ['Text', '--rdx-second'], ['Buttons', '--rdx-main'], ['Check', '--rdx-accent-line']]
const ARROW = '<svg width="18" height="22" viewBox="0 0 18 22"><path d="M1 1v17l4.6-4.2 3 6.6 2.8-1.2-3-6.5H15z" fill="currentColor" stroke="#000" stroke-opacity=".5"/></svg>'

/** Resolves when the page is whole again. `seconds` is the longest it may take. */
export async function swarm(selectors, { seconds = 4 } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) return
  const found = [...new Set(selectors.flatMap((css) => [...document.querySelectorAll(css)]))].filter((el) => {
    const box = el.getBoundingClientRect()
    return box.width && box.height && box.top < innerHeight && box.bottom > 0
  })
  // Reading order, and a box always before what is in it.
  found.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))

  const layer = document.createElement('div')
  layer.className = 'rdx-swarm'
  layer.setAttribute('aria-hidden', 'true')
  document.body.append(layer)
  const running = new Set()
  const hidden = new Map(found.map((el) => [el, el.animate({ opacity: [0, 0] }, { duration: 1e6, fill: 'both' })]))
  const built = new Map(found.map((el) => { let done; const ready = new Promise((go) => { done = go }); return [el, { ready, done }] }))

  let over = false
  let end
  const ended = new Promise((go) => { end = go })
  const quit = (e) => { if (e.isTrusted) end() }
  const play = async (el, frames, options) => {
    if (over) return
    const move = el.animate(frames, { fill: 'both', ...options })
    running.add(move)
    await move.finished.catch(() => {})
  }

  const queue = [...found]
  async function work([name, color], i) {
    const hand = document.createElement('div')
    hand.className = 'rdx-swarm-hand'
    hand.style.color = `var(${color})`
    hand.innerHTML = `${ARROW}<b><span></span></b>`
    hand.querySelector('span').textContent = name
    const line = document.createElement('div')
    line.className = 'rdx-swarm-line'
    line.style.color = `var(${color})`
    layer.append(line, hand)
    let at = [innerWidth / 2 + (i - 1.5) * 70, innerHeight / 2]
    const go = async (x, y, duration) => {
      const from = at
      at = [x, y]
      await play(hand, { transform: [`translate(${from[0]}px, ${from[1]}px)`, `translate(${x}px, ${y}px)`] }, { duration, easing: 'cubic-bezier(.3, .7, .2, 1)' })
    }
    for (let el; (el = queue.shift()) && !over; ) {
      const parent = found.findLast((other) => other !== el && other.contains(el))
      if (parent) await built.get(parent).ready
      const box = el.getBoundingClientRect()
      const big = box.height > 90
      await go(box.left, box.top, 200)
      Object.assign(line.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, visibility: 'visible' })
      const duration = big ? 340 : 240
      hidden.get(el).cancel()
      // Text and buttons appear from left to right. A box is dragged open from its corner.
      play(el, { clipPath: [big ? 'inset(0 100% 100% 0)' : 'inset(0 100% 0 0)', 'inset(0 0 0 0)'] }, { duration })
      play(line, { clipPath: ['inset(0 100% 100% 0)', 'inset(0 0 0 0)'] }, { duration })
      await go(Math.min(box.right, innerWidth - 20), Math.min(box.bottom, innerHeight - 20), duration)
      line.style.visibility = 'hidden'
      built.get(el).done()
    }
    await play(hand, { opacity: [1, 0] }, { duration: 200 })
  }

  for (const type of ['keydown', 'pointerdown', 'wheel']) addEventListener(type, quit, true)
  const limit = setTimeout(end, seconds * 1000) // whatever happens, the page comes back
  await Promise.race([ended, Promise.all(CREW.map(work))])
  over = true
  clearTimeout(limit)
  for (const type of ['keydown', 'pointerdown', 'wheel']) removeEventListener(type, quit, true)
  for (const { done } of built.values()) done()
  for (const move of [...hidden.values(), ...running]) move.cancel()
  layer.remove()
}
