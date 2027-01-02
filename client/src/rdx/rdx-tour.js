/* RDX showcase 0.2.0: plays a list of steps on the real page, so a visitor can just watch.
   In a project this is a copy. Change it in rdx-ui and run `node sync.mjs`, never here.

   showcase([
     { say: 'This is the dashboard.' },                                   // only talks
     { say: 'Here is the total.', target: '.total' },                     // points at something
     { say: 'Now it adds a cost.', target: '#add', do: 'click' },
     { say: 'It fills in the name.', target: '#name', do: 'type', text: 'Dinner' },
     { say: 'And picks a person.', target: '#who', do: 'choose', text: 'Sam' },
     { say: 'Any other action.', do: async () => { ... } },
   ])

   `target` is a CSS selector, a function that returns an element, or byText('button', 'Save').
   A step whose target never shows up is left out, so the showcase carries on.
   It never moves keyboard focus. The visitor can pause, skip or stop, and Escape stops it too. */

const PACE = 0.6 // every `wait` and `after` is multiplied by this. Higher is slower

// The guide on the card: the picture of MockPad’s AI interviewer. It is in this file so that a project needs no extra picture.
const GUIDE = 'data:image/jpeg;base64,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'

let stopCurrent = null

/** The first visible element that matches `css` and contains `text`. */
export const byText = (css, text) => () =>
  [...document.querySelectorAll(css)].find((el) => el.textContent.includes(text) && el.getClientRects().length)

/** Plays the steps. Resolves to true at the end, or false if the visitor stopped it. */
export async function showcase(steps) {
  stopCurrent?.()
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  let stopped = false
  let paused = false
  let skip = false

  const root = document.createElement('div')
  root.className = 'rdx-tour'
  // Above native dialogs too, which live in the browser's top layer.
  root.setAttribute('popover', 'manual')
  root.innerHTML = `
    <div class="rdx-tour-ring" hidden></div>
    <div class="rdx-tour-pointer" hidden><svg width="24" height="30" viewBox="0 0 18 22"><path d="M1 1v17l4.6-4.2 3 6.6 2.8-1.2-3-6.5H15z" /></svg></div>
    <section class="rdx-tour-card" aria-label="Showcase">
      <img src="${GUIDE}" alt="" width="44" height="44">
      <p role="status"></p>
      <div class="rdx-tour-controls">
        <span></span>
        <button type="button" data-a="pause">Pause</button>
        <button type="button" data-a="next">Next</button>
        <button type="button" data-a="stop">Stop</button>
      </div>
      <i class="rdx-tour-time" aria-hidden="true"></i>
    </section>`
  const $ = (css) => root.querySelector(css)
  const ring = $('.rdx-tour-ring')
  const pointer = $('.rdx-tour-pointer')
  // A modal dialog makes everything outside it unclickable, so the controls move inside the open one.
  const home = () => [...document.querySelectorAll('dialog:modal')].at(-1) ?? document.body
  const raise = () => {
    if (root.parentNode !== home()) home().append(root)
    if (!root.showPopover) return
    if (root.matches(':popover-open')) root.hidePopover()
    root.showPopover()
  }

  const stop = () => { stopped = true }
  const setPaused = (on) => { paused = on; $('[data-a=pause]').textContent = on ? 'Play' : 'Pause' }
  root.addEventListener('click', (e) => {
    const action = e.target.dataset?.a
    if (action === 'stop') stop()
    if (action === 'next') { skip = true; setPaused(false) }
    if (action === 'pause') setPaused(!paused)
  })
  const onKey = (e) => { if (e.isTrusted && e.key === 'Escape') stop() }
  // Someone who starts using the page themselves should not have to fight the showcase.
  const onPress = (e) => { if (e.isTrusted && !root.contains(e.target)) setPaused(true) }
  addEventListener('keydown', onKey, true)
  addEventListener('pointerdown', onPress, true)
  raise()
  stopCurrent = stop

  const tell = (state) => dispatchEvent(new CustomEvent('rdx-tour', { detail: state })) // rdx-stats.js counts these
  tell('start')

  // The bar shrinks until the next step. While the app itself is busy, nobody knows how long, so it slides instead.
  const bar = $('.rdx-tour-time')
  let total = 1
  let remaining = 0
  const draw = (ms) => { bar.style.transform = `scaleX(${Math.max(0, Math.min(1, ms / total))})` }

  const tick = () => new Promise((done) => setTimeout(done, 50))
  const wait = async (ms, canSkip = true) => {
    // Real time, because a browser slows timers down in a tab that is not in front.
    for (let left = ms, last = performance.now(); (left > 0 || paused) && !stopped && !(skip && canSkip); ) {
      await tick()
      const now = performance.now()
      if (!paused) left -= now - last
      last = now
      draw(remaining - ms + Math.max(0, left))
    }
    remaining -= ms
  }
  const find = async (target) => {
    for (let tries = 0; tries < 120 && !stopped; tries++) {
      const el = typeof target === 'function' ? target() : document.querySelector(target)
      if (el?.getClientRects().length) return el
      await tick()
    }
    return null
  }
  let followed = null
  const follow = () => {
    if (stopped) return
    if (root.parentNode !== home()) raise()
    const box = followed?.isConnected && followed.getClientRects().length ? followed.getBoundingClientRect() : null
    ring.hidden = pointer.hidden = !box
    if (box) {
      Object.assign(ring.style, { left: `${box.left - 5}px`, top: `${box.top - 5}px`, width: `${box.width + 10}px`, height: `${box.height + 10}px` })
      pointer.style.transform = `translate(${box.left + Math.min(box.width / 2, 160)}px, ${box.top + Math.min(box.height / 2, 60)}px)`
      // Keep the caption away from what it talks about.
      $('.rdx-tour-card').classList.toggle('top', box.bottom > innerHeight - 190 && box.top > 190)
    }
    requestAnimationFrame(follow)
  }
  follow()

  // Frameworks listen for real input events and ignore a plain `.value =`.
  const setValue = (el, value) => {
    const type = el instanceof HTMLSelectElement ? HTMLSelectElement : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement
    Object.getOwnPropertyDescriptor(type.prototype, 'value').set.call(el, value)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    if (type === HTMLSelectElement) el.dispatchEvent(new Event('change', { bubbles: true }))
  }

  let finished = false
  try {
    for (const [i, step] of steps.entries()) {
      if (stopped) break
      skip = false
      const el = step.target ? await find(step.target) : null
      if (stopped) break
      if (step.target && !el) { console.warn('Showcase: nothing found for', step.say); continue }
      if (el?.closest('dialog, [popover]')) raise()
      followed = el
      el?.scrollIntoView({ block: el.offsetHeight > innerHeight * 0.7 ? 'start' : 'nearest', behavior: still ? 'auto' : 'smooth' })
      $('p').textContent = step.say
      $('span').textContent = `${i + 1} of ${steps.length}`
      // About as long as it takes to read the caption.
      const reading = step.wait != null ? step.wait * PACE : Math.max(1200, step.say.split(/\s+/).length * 200)
      const after = (step.after ?? 600) * PACE
      const typing = still ? 0 : 25
      total = remaining = reading + after + (step.do === 'click' ? 200 : step.do === 'type' ? step.text.length * typing : 0)
      draw(total)
      await wait(reading)
      if (stopped) break

      if (step.do === 'click') {
        pointer.classList.add('press')
        el.click()
        await wait(200, false)
        pointer.classList.remove('press')
      } else if (step.do === 'type') {
        for (let n = 1; n <= step.text.length && !stopped; n++) {
          setValue(el, step.text.slice(0, skip ? (n = step.text.length) : n))
          await wait(typing)
        }
      } else if (step.do === 'choose') {
        const option = [...el.options].find((o) => o.text.includes(step.text))
        if (option) setValue(el, option.value)
      } else if (typeof step.do === 'function') {
        bar.classList.add('busy')
        await step.do(el)
        bar.classList.remove('busy')
      }
      await wait(after)
    }
    finished = !stopped
  } finally {
    stopped = true
    if (stopCurrent === stop) stopCurrent = null
    removeEventListener('keydown', onKey, true)
    removeEventListener('pointerdown', onPress, true)
    root.remove()
    tell(finished ? 'done' : 'stop')
  }
  return finished
}
