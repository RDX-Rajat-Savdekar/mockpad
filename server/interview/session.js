const { checkDrawing, describeDrawing, drawCard, reviewInterview, takeNote } = require('./board')
const { openMuse } = require('./muse')
const { NOTICE_MS, holdMs } = require('./pace')
const { ASK, HINT, KINDS, ROUNDS, TELL, helper, interviewer } = require('./prompts')

// People are often thinking, so guided practice only shows a line and nobody speaks up early.
const SILENCE_MS = { guided: 75_000, real: 120_000 }
const BASE64_PER_MS = 64 // 24 kHz, 16-bit sound
const TYPING_MS = 1500 // wait for a pause in typing before replying
const MAX_WAIT_MS = 8000
const CUT_IN_MS = 1200 // talked over this soon, the reply came too early
const THINKING_MS = 450 // a pause shorter than this is not shown as thinking
const DRAW_AFTER = 50 // characters of a reply that say what it is about
const MAX_CARDS = 60 // per interview
const RETRIES_MS = [500, 1000, 2000, 4000, 8000]
const MAX_PAD = 12_000

const asText = (turns) => turns.map(({ who, text }) => `${who === 'you' ? 'Candidate' : 'Interviewer'}: ${text}`).join('\n')

// One practice interview. It outlives any single connection to Muse: pausing closes the
// interviewer and opens the helper, and going on opens the interviewer again with what was said.
// `saved` is what save() of an earlier one returned; that one goes on once its person rejoins.
function createInterview({ key, url, round: roundId, kind: kindId = ROUNDS[roundId].kind, style = 'guided', question, guide = '', starter = '', startNotes = '', voice, helperVoice, patience, send, open = openMuse, hold = holdMs, draw = drawCard, observe = takeNote, review = reviewInterview, autoDraw = true, silenceMs = SILENCE_MS[style], retries = RETRIES_MS, saved }) {
  const kind = KINDS[kindId]
  const turns = saved?.turns ?? [] // the interview: { id, who, text, at }
  const observed = saved?.observed ?? [] // the interviewer's private notes: { id, heard, missing, stronger }
  const pauses = saved?.pauses ?? [] // { at, talk }
  let mode = saved?.mode ?? 'interview' // or 'help'
  let talk = mode === 'help' ? pauses.at(-1).talk : [] // the current talk with the helper
  let line = null // the open connection
  let generation = 0 // things a closed connection still says are ignored
  let pad = saved?.pad ?? starter
  let padSent = null
  let typedAt = 0
  let activeAt = Date.now()
  let signAt = Date.now() // when the person last did anything
  let checkedIn = false
  let away = false // the page is hidden behind another tab
  let heardUntil = 0 // when the last of the reply will have been heard
  let resting = saved?.resting ?? false // nobody was there, so the paid connection is closed until they are
  let notes = saved?.notes ?? startNotes
  let drawing = saved?.drawing ?? { boxes: [], arrows: [] }
  let drawingSent = ''
  let comments = saved?.comments ?? []
  let notedUpTo = saved?.notedUpTo ?? null // the last answer that has its note
  let notesSent = ''
  let answerFrom = null // when the current answer began
  let held = null // a reply made early and kept silent: { id, at, from, events, timer, thinking }
  let playedAt = 0 // when the last reply began to be heard
  let extra = 0 // more quiet, for somebody it cut in on
  let parts = new Map() // what was said between pauses -> { turn, text }, joined to one turn
  let pending = null // the card being drawn
  let drawn = saved?.drawn ?? 0
  let making = false // something the person asked for
  let shown = null // the last picture, for the current talk
  let drawnFor = null // the reply that has its card
  let spoken = ''
  let sayId = saved?.sayId ?? 0 // the page knows what was said by it
  let replyTimer = null
  let retryTimer = null
  let attempt = 0
  let ended = false
  let elapsed = saved?.elapsed ?? 0
  let runningSince = null

  const clock = () => elapsed + (runningSince ? Date.now() - runningSince : 0)
  function runClock(on) {
    elapsed = clock()
    runningSince = on ? Date.now() : null
    send({ type: 'clock', ms: elapsed, running: on })
  }
  const list = () => (mode === 'help' ? talk : turns)

  function putPad() {
    if (notes !== notesSent) {
      notesSent = notes
      line.note(`NOTES:\n${notes.slice(-3000)}`)
    }
    const drawn = describeDrawing(drawing)
    if (drawn !== drawingSent) {
      drawingSent = drawn
      line.note(`DRAWING:\n${drawn || '(empty)'}`)
    }
    if (pad === padSent) return
    padSent = pad
    // Only the end, which is where people type, when it does not fit in one message.
    line.note(`PAD${pad.length > 3300 ? ' (last part)' : ''}:\n${pad.slice(-3300)}`)
  }

  // Draws what the talk is about. A newer card replaces one still being drawn.
  async function drawNow(asked = false, request = '') {
    if (drawn >= MAX_CARDS) return
    pending?.abort()
    const mine = pending = new AbortController()
    const here = mode
    const said = here === 'help'
      ? `${asText(turns).slice(-2500)}\n\nThe interview is paused. The learner and the tutor:\n${talk.map(({ who, text }) => `${who === 'you' ? 'Learner' : 'Tutor'}: ${text}`).join('\n')}\nTutor: ${spoken}`
      : `${asText(turns)}\nInterviewer: ${spoken}`
    drawn += 1
    making = asked
    send({ type: 'drawing', on: true })
    const draft = drawn // the same picture may be sent again, further on
    let sent = ''
    const show = (card) => {
      const text = JSON.stringify(card)
      if (pending !== mine || ended || text === sent) return
      sent = text
      shown = card
      send({ type: 'card', mode: here, draft, after: `s${sayId}`, card })
    }
    try {
      const { card, comments: more } = await draw({ key, mode: here, round: roundId, question, conversation: said, pad, notes, drawing, template: `${starter}\n${startNotes}`, comments, shown, asked, request, onCard: show, signal: AbortSignal.any([mine.signal, AbortSignal.timeout(request ? 60_000 : 25_000)]) })
      if (pending !== mine || ended) return
      if (more.length) {
        comments = [...comments, ...more].slice(-20)
        send({ type: 'comments', mode: here, comments: more })
        line?.note(`COMMENTS:\n${more.map((c) => `${c.box ? `on box ${c.box}` : `on "${c.quote}"`}: ${c.text}`).join('\n')}`)
      }
      if (card) {
        show(card)
        if (here === mode) line?.note(`BOARD: ${JSON.stringify(card.kind === 'demo' ? { ...card, html: '(a small interactive page)' } : card).slice(0, 3000)}`)
      } else if (asked) send({ type: 'notice', text: 'There is nothing to draw yet. Talk a little first.' })
    } catch (error) {
      if (pending !== mine || ended) return
      console.error('[interview] the board could not be drawn:', error.name, error.message.slice(0, 40))
      if (asked) send({ type: 'notice', text: 'The board could not be drawn. Try again.' })
    } finally {
      if (pending === mine) {
        pending = null
        making = false
        send({ type: 'drawing', on: false })
      }
    }
  }

  // The interviewer's own note on the answer that was just finished.
  async function noteAnswer() {
    const answers = turns.slice(turns.findLastIndex((t) => t.who === 'interviewer') + 1).filter((t) => t.text)
    const last = answers.at(-1)
    if (!last || last.id === notedUpTo || answers.map((t) => t.text).join(' ').split(/\s+/).length < 6) return
    notedUpTo = last.id
    const reply = spoken
    try {
      const { note, step } = await observe({ key, question, steps: kind.steps, conversation: asText(turns), answer: answers.map((t) => t.text).join(' '), reply, pad, notes, drawing, signal: AbortSignal.timeout(25_000) })
      if (ended || !turns.some((t) => t.id === last.id)) return // taken back meanwhile
      if (step !== null && last.id === notedUpTo) send({ type: 'step', step }) // not from an older, slower note
      if (!note) return
      observed.push({ id: last.id, ...note })
      send({ type: 'observed', note: observed.at(-1) })
    } catch (error) {
      console.error('[interview] no note was taken:', error.name, error.message.slice(0, 40))
    }
  }

  // Everything a reply does waits here until the person has been quiet long enough.
  const play = (fn) => (...args) => (held ? held.events.push(() => fn(...args)) : fn(...args))

  function keepSilent(id) {
    dropHeld()
    const here = mode
    held = { id, at: Date.now(), from: answerFrom ?? Date.now(), events: [] }
    held.thinking = setTimeout(() => send({ type: 'state', mode: here, state: 'thinking' }), THINKING_MS)
    judge(null)
  }
  function judge(text) {
    clearTimeout(held.timer)
    const left = held.at + hold(text, held.at - held.from, patience) + extra - Date.now()
    if (left > 0) held.timer = setTimeout(release, left)
    else release()
  }
  function release() {
    const { events, thinking } = held
    clearTimeout(thinking)
    held = null
    if (!events.length) send({ type: 'state', mode, state: 'thinking' })
    for (const event of events) event()
  }
  function dropHeld() {
    clearTimeout(held?.timer)
    clearTimeout(held?.thinking)
    held = null
  }

  // Pauses cut an answer into parts. Until somebody replies, they are one turn.
  function partOf(id) {
    if (!parts.has(id)) {
      const last = list().at(-1)
      parts.set(id, { turn: last?.who === 'you' ? last.id : id, text: '' })
    }
    return parts.get(id)
  }

  function replyWhenReady(since = Date.now()) {
    clearTimeout(replyTimer)
    const busy = mode === 'interview' && Date.now() - typedAt < TYPING_MS && Date.now() - since < MAX_WAIT_MS
    if (busy) {
      replyTimer = setTimeout(() => replyWhenReady(since), 300)
      return
    }
    putPad()
    line.reply()
  }

  function tell(text) {
    clearTimeout(replyTimer)
    dropHeld()
    putPad()
    line.note(text)
    line.reply()
  }

  function connect(opening) {
    const mine = ++generation
    const here = mode
    const helping = mode === 'help'
    const live = (fn) => (...args) => { if (mine === generation && !ended) fn(...args) }
    padSent = null
    notesSent = ''
    drawingSent = ''
    answerFrom = null
    parts = new Map()
    spoken = ''
    resting = false
    send({ type: 'state', mode, state: 'connecting' })
    line = open({
      key,
      url,
      patience: NOTICE_MS,
      voice: helping ? helperVoice : voice,
      instructions: helping ? helper(question, asText(turns).slice(-24_000), pad.slice(-MAX_PAD), observed.map((o) => `${o.heard}${o.missing ? ` Missing: ${o.missing}` : ''}`).join('\n').slice(-4000), guide) : interviewer(kind, question, guide, style),
      history: list(),
      on: {
        ready: live(() => {
          activeAt = Date.now()
          if (!helping) runClock(true)
          tell(opening)
        }),
        partial: live((id, text) => {
          signAt = Date.now()
          send({ type: 'partial', mode: here, id: partOf(id).turn, text })
        }),
        heard: live((id, text) => {
          const part = partOf(id)
          part.text = text.trim()
          const whole = [...parts.values()].filter((p) => p.turn === part.turn && p.text).map((p) => p.text).join(' ')
          let turn = list().find((t) => t.id === part.turn)
          if (turn) turn.text = whole
          else if (whole) list().push(turn = { id: part.turn, who: 'you', text: whole, at: clock() })
          send({ type: 'turn', mode: here, id: part.turn, who: 'you', text: whole, at: turn?.at ?? clock() })
          if (held?.id === id) judge(whole)
        }),
        turn: live((id) => {
          // Holds its place: the words can arrive after the reply has begun.
          if (id && partOf(id).turn === id && !list().some((t) => t.id === id)) list().push({ id, who: 'you', text: '', at: clock() })
          activeAt = signAt = Date.now()
          keepSilent(id)
          replyWhenReady()
        }),
        interrupted: live(() => {
          clearTimeout(replyTimer)
          if (Date.now() - playedAt < CUT_IN_MS && answerFrom) extra = Math.min(1200, extra + 400)
          dropHeld() // Muse forgets a reply it was still making
          activeAt = signAt = Date.now()
          checkedIn = false
          answerFrom ??= Date.now()
          keepSpoken()
          send({ type: 'hush' })
          send({ type: 'state', mode: here, state: 'hearing' })
        }),
        speaking: live(play(() => {
          keepSpoken()
          sayId += 1
          playedAt = Date.now()
          send({ type: 'state', mode: here, state: 'speaking' })
        })),
        text: live(play((text) => {
          spoken += text
          send({ type: 'text', mode: here, id: `s${sayId}`, text })
          if (drawnFor !== sayId && spoken.length >= DRAW_AFTER) {
            drawnFor = sayId
            if (!helping) noteAnswer()
            if (autoDraw && !making) drawNow() // what was asked for is not thrown away
          }
        })),
        audio: live(play((audio) => {
          activeAt = Date.now() + 4000
          heardUntil = Math.max(heardUntil, Date.now()) + audio.length / BASE64_PER_MS
          send({ type: 'audio', audio })
        })),
        done: live(play((status) => {
          keepSpoken()
          if (status === 'completed') {
            answerFrom = null // cut off, the answer is still going
            attempt = 0 // only now: a line that opens and drops again must not be opened for ever
          }
          if (status === 'failed') send({ type: 'notice', text: 'Muse could not answer that. Say it again, or press Repeat.' })
          send({ type: 'state', mode: here, state: 'listening' })
        })),
        closed: live((reason) => lost(reason, opening)),
      },
    })
  }

  // Keeps what was said, also when the person talked over it.
  function keepSpoken() {
    const text = spoken.trim()
    spoken = ''
    if (!text) return
    list().push({ id: `s${sayId}`, who: mode === 'help' ? 'helper' : 'interviewer', text, at: clock() })
    send({ type: 'turn', mode, id: `s${sayId}`, who: mode === 'help' ? 'helper' : 'interviewer', text, at: clock() })
  }

  function lost(reason, opening) {
    keepSpoken()
    clearTimeout(replyTimer)
    dropHeld()
    if (runningSince) runClock(false)
    if (reason === 'refused' || attempt >= retries.length) {
      send({ type: 'state', mode, state: 'lost' })
      return
    }
    send({ type: 'state', mode, state: 'reconnecting' })
    const next = list().length ? TELL.reconnect : opening
    retryTimer = setTimeout(() => connect(next), retries[attempt++])
  }

  function leaveLine() {
    keepSpoken()
    clearTimeout(replyTimer)
    dropHeld()
    clearTimeout(retryTimer)
    generation += 1
    attempt = 0
    line?.close()
    line = null
    pending?.abort()
    pending = null
    making = false
    send({ type: 'drawing', on: false })
    send({ type: 'hush' })
    if (runningSince) runClock(false)
  }

  function reconnect(opening = TELL.reconnect) {
    leaveLine()
    signAt = Date.now()
    send({ type: 'turns', turns, observed })
    connect(list().length ? opening : mode === 'help' ? ASK.hello : TELL.start)
  }

  // Silence costs as much as speech.
  function rest() {
    if (resting || ended || !line) return
    leaveLine()
    resting = true
    send({ type: 'state', mode, state: 'resting' })
  }
  const wake = () => resting && reconnect(TELL.awake)

  // The person did something. The page also sends things again by itself, which says nothing.
  function didSomething() {
    typedAt = signAt = Date.now()
    checkedIn = false
    wake()
  }

  const silence = setInterval(() => {
    if (ended || mode !== 'interview' || checkedIn || !runningSince) return
    if (Date.now() - Math.max(activeAt, typedAt) < silenceMs) return
    checkedIn = true
    if (style === 'guided') send({ type: 'quiet' })
    else tell(TELL.silence)
  }, Math.min(1000, silenceMs)).unref()

  if (!saved) connect(TELL.start)

  return {
    hear: (pcm) => line?.hear(pcm),
    type(text) {
      const next = String(text).slice(0, MAX_PAD)
      if (next === pad) return
      pad = next
      didSomething()
    },
    write(text) {
      const next = String(text).slice(0, 4000)
      if (next === notes) return
      notes = next
      didSomething()
    },
    draws(next) {
      const now = checkDrawing(next)
      if (JSON.stringify(now) === JSON.stringify(drawing)) return
      drawing = now
      didSomething()
    },
    dismiss(text) { comments = comments.filter((c) => c.text !== text) },
    review: () => review({ key, round: roundId, question, guide, turns: turns.filter((t) => t.text), conversation: asText(turns), observed, pauses: pauses.length, pad, notes, drawing, signal: AbortSignal.timeout(50_000) }),
    setAutoDraw(on) { autoDraw = on },
    // `request` is what the person asked for in words, or nothing for a diagram of the talk.
    show(request) {
      signAt = Date.now()
      wake()
      drawNow(true, request)
    },
    press(name) {
      if (resting) return wake()
      const text = mode === 'help' ? ASK[name] : name === 'hint' ? HINT[style] : TELL[name]
      if (!line || !text || !['hint', 'repeat', 'about', 'wrong', 'next', 'explain'].includes(name)) return
      signAt = Date.now()
      line.hush()
      keepSpoken()
      send({ type: 'hush' })
      tell(text)
    },
    rest,
    resting: () => resting,
    setAway(on) {
      const back = away && !on // the page also says it again after a lost connection
      away = on
      if (back) wake()
    },
    isAway: () => away,
    pause(name) {
      if (mode === 'help') return
      leaveLine()
      signAt = Date.now()
      mode = 'help'
      talk = []
      shown = null
      pauses.push({ at: clock(), talk })
      connect(Object.hasOwn(ASK, name ?? '') ? ASK[name] : ASK.hello)
    },
    // `again` takes back the last answer, so the person can give a better one.
    resume(again) {
      if (mode !== 'help') return
      leaveLine()
      signAt = Date.now()
      mode = 'interview'
      talk = []
      shown = null
      let retry = false
      const answer = again ? turns.findLastIndex((t) => t.who === 'you') : -1
      if (answer > 0) {
        while (answer > 0 && turns[turns.length - 1].who !== 'you') turns.pop()
        while (turns.at(-1)?.who === 'you') turns.pop()
        retry = true
        const kept = new Set(turns.map((t) => t.id))
        observed.splice(0, Infinity, ...observed.filter((o) => kept.has(o.id)))
        send({ type: 'turns', turns, observed })
      }
      connect(turns.length ? (retry ? TELL.retry : TELL.resume) : TELL.start)
    },
    // The page lost its own connection. Nothing is said to nobody meanwhile.
    park: leaveLine,
    // On a new connection of the page. Somebody who was not there is not back because of that.
    rejoin() {
      send({ type: 'turns', turns, observed })
      if (resting) return send({ type: 'state', mode, state: 'resting' })
      const before = signAt
      reconnect()
      signAt = before
    },
    reconnect() {
      if (resting) return wake()
      if (!line || !runningSince) reconnect()
    },
    idleMs: () => Date.now() - Math.max(signAt, heardUntil),
    snapshot: () => ({ round: roundId, mode, turns, talk, pad, observed, pauses, ms: clock() }),
    // Everything that is needed to go on in another process. Park it first.
    save: () => ({ turns, observed, pauses, mode, pad, notes, drawing, comments, notedUpTo, drawn, sayId, resting, autoDraw, elapsed: clock() }),
    drop: () => line?.drop(), // as a bad network would, to try reconnecting
    end() {
      if (ended) return
      leaveLine()
      ended = true
      clearInterval(silence)
    },
  }
}

module.exports = { createInterview }
