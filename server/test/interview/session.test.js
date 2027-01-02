const assert = require('assert/strict')
const test = require('node:test')
const { createInterview } = require('../../interview/session')
const { fitHistory } = require('../../interview/muse')
const { holdMs } = require('../../interview/pace')

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// Stands in for Muse: records what it was opened with and lets a test speak for it.
function fake(more) {
  const lines = []
  const sent = []
  const interview = createInterview({
    key: 'k', round: 'coding', question: 'Return the k most common words.', voice: 'a', helperVoice: 'b', patience: 600, retries: [5, 5], hold: () => 0, send: (m) => sent.push(m), ...more,
    open: (options) => {
      const line = { ...options, notes: [], replies: 0, closed: false, note: (t) => line.notes.push(t), reply: () => { line.replies += 1 }, hush() {}, hear() {}, close: () => { line.closed = true }, drop: () => options.on.closed('dropped') }
      lines.push(line)
      return line
    },
  })
  const say = (text) => { const { on } = lines.at(-1); on.speaking(); on.text(text); on.done('completed') }
  const answer = (id, text) => { const { on } = lines.at(-1); on.turn(id); on.heard(id, text) }
  return { interview, lines, sent, say, answer }
}

test('pausing closes the interviewer, stops the clock and tells the helper what happened', async () => {
  const t = fake()
  t.lines[0].on.ready()
  t.say('How would you start?')
  t.answer('u1', 'Sort the words first')
  t.interview.type('words.sort()')
  t.interview.pause()
  assert.equal(t.lines[0].closed, true)
  assert.match(t.lines[1].instructions, /Interviewer: How would you start\?\nCandidate: Sort the words first/)
  assert.match(t.lines[1].instructions, /words\.sort\(\)/)
  const { ms } = t.interview.snapshot()
  await wait(30)
  assert.equal(t.interview.snapshot().ms, ms)
  t.interview.end()
})

test('the interviewer comes back with the interview and nothing from the helper', () => {
  const t = fake()
  t.lines[0].on.ready()
  t.say('How would you start?')
  t.answer('u1', 'Sort the words first')
  t.interview.pause()
  t.lines[1].on.ready()
  t.say('Counting them first helps.')
  t.answer('h1', 'I feel stupid')
  t.interview.resume()
  assert.deepEqual(t.lines[2].history.map(({ text }) => text), ['How would you start?', 'Sort the words first'])
  assert.doesNotMatch(JSON.stringify([t.lines[2].instructions, t.lines[2].history]), /stupid|Counting them/)
  t.interview.end()
})

test('answering again takes back the last answer and what followed it', () => {
  const t = fake()
  t.lines[0].on.ready()
  t.say('Q1')
  t.answer('u1', 'A1')
  t.say('Q2')
  t.answer('u2', 'wrong')
  t.say('Why?')
  t.interview.pause()
  t.interview.resume(true)
  assert.deepEqual(t.lines[2].history.map(({ text }) => text), ['Q1', 'A1', 'Q2'])
  t.interview.end()
})

test('a dropped connection comes back with everything said, then gives up after the last try', async () => {
  const t = fake()
  t.lines[0].on.ready()
  t.say('Q1')
  t.answer('u1', 'A1')
  t.lines[0].on.speaking()
  t.lines[0].on.text('Half a sen')
  t.interview.drop()
  await wait(20)
  assert.deepEqual(t.lines[1].history.map(({ text }) => text), ['Q1', 'A1', 'Half a sen'])
  t.interview.drop()
  await wait(20)
  t.interview.drop()
  await wait(20)
  assert.equal(t.lines.length, 3)
  assert.equal(t.sent.findLast((m) => m.type === 'state').state, 'lost')
  t.interview.reconnect()
  assert.equal(t.lines.length, 4)
  t.interview.end()
})

test('late words from a closed connection are ignored', () => {
  const t = fake()
  t.lines[0].on.ready()
  t.say('Q1')
  t.interview.pause()
  t.lines[0].on.heard('late', 'said to the interviewer')
  assert.equal(t.interview.snapshot().talk.length, 0)
  t.interview.end()
})

test('guided practice only shows a line after a silence, so nobody is cut off while thinking', async () => {
  const t = fake({ silenceMs: 40 })
  t.lines[0].on.ready()
  await wait(150)
  assert.equal(t.sent.filter((m) => m.type === 'quiet').length, 1)
  assert.equal(t.lines[0].replies, 1) // only the greeting
  t.interview.end()
})

test('a hint asks for a try first in guided practice, and is a nudge in a real interview', () => {
  for (const [style, words] of [['guided', /tried or would try/], ['real', /one small nudge/]]) {
    const t = fake({ style })
    t.lines[0].on.ready()
    t.interview.press('hint')
    assert.match(t.lines[0].notes.at(-1), words)
    t.interview.end()
  }
})

test('the interviewer follows the kind of question and the chosen mode', () => {
  const t = fake({ kind: 'debugging', style: 'real' })
  assert.match(t.lines[0].instructions, /state a theory/)
  assert.match(t.lines[0].instructions, /realistic interview/)
  t.interview.end()
  const plain = fake()
  assert.match(plain.lines[0].instructions, /agree a plan/)
  assert.match(plain.lines[0].instructions, /guided practice/)
  plain.interview.end()
})

test('a real interviewer checks in once after a silence, but not while paused', async () => {
  const t = fake({ style: 'real', silenceMs: 40 })
  t.lines[0].on.ready()
  await wait(150)
  assert.equal(t.lines[0].notes.filter((n) => /quiet for a while/.test(n)).length, 1)
  t.interview.pause()
  t.lines[1].on.ready()
  await wait(100)
  assert.equal(t.lines[1].notes.some((n) => /quiet for a while/.test(n)), false)
  t.interview.end()
})

test('history keeps the newest turns that fit and skips empty ones', () => {
  const turns = [{ who: 'interviewer', text: 'old'.repeat(10) }, { who: 'you', text: '' }, { who: 'you', text: 'new' }]
  assert.deepEqual(fitHistory(turns, 10), [{ role: 'user', text: 'new' }])
})

test('two turns of one side in a row are joined, because Muse refuses them', () => {
  const turns = [{ who: 'interviewer', text: 'One.' }, { who: 'interviewer', text: 'Two.' }, { who: 'you', text: 'Yes.' }]
  assert.deepEqual(fitHistory(turns), [{ role: 'assistant', text: 'One. Two.' }, { role: 'user', text: 'Yes.' }])
})

const CARD = { kind: 'list', title: 'Cases', note: '', items: ['empty list'] }

test('a reply gets one card, and the AI is told what is on it', async () => {
  const asked = []
  const t = fake({ draw: async (o) => { asked.push(o); return { card: CARD, comments: [{ on: 'notes', quote: 'k can be zero', text: 'What then?' }] } } })
  t.lines[0].on.ready()
  t.interview.write('k can be zero')
  t.lines[0].on.speaking()
  t.lines[0].on.text('What happens in your sort when two words have ')
  t.lines[0].on.text('the same count, and why?')
  t.lines[0].on.text(' Take your time.')
  await wait(5)
  assert.equal(asked.length, 1)
  assert.equal(asked[0].notes, 'k can be zero')
  assert.equal(t.sent.filter((m) => m.type === 'card').length, 1)
  assert.ok(t.lines[0].notes.some((n) => n.startsWith('BOARD:')))
  assert.equal(t.sent.find((m) => m.type === 'comments').comments[0].text, 'What then?')
  t.interview.end()
})

test('a card still being drawn when the interview pauses is dropped', async () => {
  let finish
  const t = fake({ draw: () => new Promise((r) => { finish = r }) })
  t.lines[0].on.ready()
  t.interview.show()
  t.interview.pause()
  finish({ card: CARD, comments: [] })
  await wait(5)
  assert.equal(t.sent.some((m) => m.type === 'card'), false)
  t.interview.end()
})

test('how long it stays quiet depends on the words', () => {
  const after = (text, talked = 2000) => holdMs(text, talked, 600)
  assert.ok(after('Does that make sense?') < after('Can the list be empty?'))
  assert.equal(after('Can the list be empty?'), after('I would sort them.'))
  assert.ok(after('I would sort them.') < after('I would sort them.', 20_000))
  assert.ok(after('I would sort them.', 20_000) < after('I would sort them and'))
  assert.equal(after('I would sort them, um.'), after(null))
  assert.equal(after('That’s it.'), after('What do you think?'))
  assert.ok(holdMs('I would sort them.', 0, 400) < holdMs('I would sort them.', 0, 1000))
})

test('a reply is made at once, kept silent, and dropped when the person goes on', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 })
  const f = fake({ retries: [], hold: (text) => (text === null ? 2000 : 1000) })
  const { on } = f.lines[0]
  on.ready()
  const before = f.lines[0].replies
  const heardBy = () => f.sent.filter((m) => m.type === 'audio').length
  on.interrupted()
  on.turn('a')
  assert.equal(f.lines[0].replies, before + 1)
  on.heard('a', 'I would count them.')
  on.speaking(); on.text('Too early'); on.audio('x')
  t.mock.timers.tick(900)
  assert.equal(heardBy(), 0)
  on.done('cancelled'); on.interrupted()
  t.mock.timers.tick(5000)
  assert.equal(heardBy(), 0)
  on.turn('b')
  on.heard('b', ' Then sort them.')
  on.speaking(); on.text('And ties?'); on.audio('y'); on.done('completed')
  t.mock.timers.tick(1000)
  assert.equal(heardBy(), 1)
  assert.deepEqual(f.interview.snapshot().turns.map(({ id, text }) => [id, text]), [['a', 'I would count them. Then sort them.'], ['s1', 'And ties?']])
  f.interview.end()
})

test('the interviewer takes one note per finished answer, and the helper reads it', async () => {
  const asked = []
  const t = fake({ draw: async () => ({ card: null, comments: [] }), observe: async (o) => { asked.push(o.answer); return { note: { heard: 'Counts first', missing: 'Ties', stronger: '' }, step: 1 } } })
  const reply = () => { t.lines[0].on.speaking(); t.lines[0].on.text('What happens in your sort when two words have the same count?'); t.lines[0].on.done('completed') }
  t.lines[0].on.ready()
  reply()
  t.answer('u1', 'I would count every word')
  t.answer('u2', 'and then sort them all')
  reply()
  reply()
  await wait(5)
  assert.deepEqual(asked, ['I would count every word and then sort them all'])
  assert.equal(t.sent.find((m) => m.type === 'observed').note.id, 'u1')
  assert.equal(t.sent.find((m) => m.type === 'step').step, 1)
  t.interview.pause()
  assert.match(t.lines[1].instructions, /Counts first Missing: Ties/)
  t.interview.resume(true)
  assert.equal(t.interview.snapshot().observed.length, 0)
  t.interview.end()
})

test('after cutting in on somebody, it waits longer', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 })
  const f = fake({ retries: [], hold: () => 1000 })
  const { on } = f.lines[0]
  const audio = () => f.sent.filter((m) => m.type === 'audio').length
  on.ready()
  on.interrupted(); on.turn('a'); on.speaking(); on.audio('x')
  t.mock.timers.tick(1000)
  assert.equal(audio(), 1)
  t.mock.timers.tick(500)
  on.done('cancelled'); on.interrupted(); on.turn('b'); on.speaking(); on.audio('y')
  t.mock.timers.tick(1300)
  assert.equal(audio(), 1)
  t.mock.timers.tick(100)
  assert.equal(audio(), 2)
  f.interview.end()
})

test('what was typed reaches Muse before each reply, and only when it changed', () => {
  const t = fake()
  const { on, notes } = t.lines[0]
  on.ready()
  const pads = () => notes.filter((n) => n.startsWith('PAD')).length
  assert.equal(pads(), 1)
  t.interview.type('counts = {}')
  t.interview.press('hint')
  assert.match(notes.findLast((n) => n.startsWith('PAD')), /counts = \{\}/)
  t.interview.press('repeat')
  assert.equal(pads(), 2)
  t.interview.end()
})

test('a picture that was asked for is drawn as a diagram, knowing the one before it', async () => {
  const asked = []
  const t = fake({ draw: async (o) => { asked.push(o); return { card: CARD, comments: [] } } })
  t.lines[0].on.ready()
  t.interview.show()
  await wait(5)
  t.interview.show()
  await wait(5)
  assert.deepEqual(asked.map((o) => [o.asked, o.shown]), [[true, null], [true, CARD]])
  t.interview.pause()
  t.interview.show()
  await wait(5)
  assert.equal(asked[2].shown, null)
  t.interview.end()
})

test('while the page is away nothing runs, and it comes back to the same talk', () => {
  const t = fake()
  t.lines[0].on.ready()
  t.say('How would you start?')
  t.answer('u1', 'Sort the words first')
  t.interview.park()
  assert.equal(t.lines[0].closed, true)
  t.interview.reconnect()
  assert.equal(t.lines.length, 2)
  assert.deepEqual(t.sent.findLast((m) => m.type === 'turns').turns.map((x) => x.text), ['How would you start?', 'Sort the words first'])
  t.interview.end()
})

test('a line that opens and drops again and again is given up on', async () => {
  const t = fake({ retries: [1, 1] })
  for (let i = 0; i < 6; i += 1) {
    t.lines.at(-1).on.ready()
    t.lines.at(-1).on.closed('dropped')
    await wait(10)
  }
  assert.equal(t.lines.length, 3)
  t.interview.end()
})

test('something the person asked for is not thrown away when the interviewer speaks', async () => {
  const asked = []
  const t = fake({ draw: (o) => { asked.push(o); return new Promise(() => {}) } })
  t.lines[0].on.ready()
  t.interview.show('a cache I can play with')
  t.say('What happens in your sort when two words have the same count?')
  assert.deepEqual(asked.map((o) => o.request), ['a cache I can play with'])
  assert.equal(asked[0].signal.aborted, false)
  t.interview.end()
})

test('answer notes reach the interviewer, the helper and the review, but nothing shown during the interview', async () => {
  const seen = { draw: [], observe: [], review: [] }
  const keep = (name, result) => async (options) => { seen[name].push(options); return result }
  const t = fake({ guide: 'use a heap', draw: keep('draw', { card: null, comments: [] }), observe: keep('observe', { note: null, step: null }), review: keep('review', {}) })
  t.lines[0].on.ready()
  t.say('How would you start?')
  t.answer('a1', 'I would count each word in a map and then sort the words by their count.')
  t.say('What happens in your sort when two words have the same count?')
  t.interview.show()
  await wait(5)
  await t.interview.review()
  t.interview.pause()
  assert.match(t.lines[0].instructions, /use a heap/)
  assert.match(t.lines.at(-1).instructions, /tutor[^]*use a heap/)
  assert.match(JSON.stringify(seen.review), /use a heap/)
  assert.ok(seen.draw.length && seen.observe.length)
  assert.doesNotMatch(JSON.stringify([seen.draw, seen.observe]), /heap/)
  t.interview.end()
  assert.doesNotMatch(fake().lines[0].instructions, /answer notes/)
})
