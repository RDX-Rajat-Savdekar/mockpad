import { WS_SERVER } from '../../utils/server'
import { kindOf } from '../../utils/interviewQuestion'
import { saveReport } from '../../utils/interviewReports'
import micWorkletUrl from '../voice/micWorklet.js?url&no-inline'
import { createSpeaker } from '../voice/speaker'

const URL = `${WS_SERVER}/api/interview`
const CODE_KEY = 'mockpad-interview-code' // for this tab only
const BACK_AFTER_MS = [500, 1000, 2000, 4000, 8000, 15_000, 15_000, 15_000] // the server waits 90 seconds
const TYPING_MS = 250
const MAX_COMMENTS = 20

const EMPTY = {
  mode: 'interview', // or 'help', while paused
  state: 'connecting',
  clock: { ms: 0, running: false, at: 0 },
  turns: { interview: [], help: [] }, // { id, who, text, at, live }
  cards: [], // { id, mode, after, card }
  observed: [], // the interviewer's notes on answers: { id, heard, missing, stronger }
  comments: [], // { on, quote, box, label, text }
  pauses: [], // { at, talk }
  pad: '',
  notes: '',
  step: 0, // of the round's guide
  quiet: false, // nothing was said or done for a while
  drawing: false, // the AI is making a picture
  muted: false,
  notice: '',
}
const START = { screen: 'checking', problem: '', busy: false, round: null, question: null, startedAt: 0, report: null, ...EMPTY }

function readCode() {
  try { return sessionStorage.getItem(CODE_KEY) ?? '' } catch { return '' }
}
function keepCode(code) {
  try { sessionStorage.setItem(CODE_KEY, code) } catch { /* it is asked for again */ }
}

// One person's interview: the connection, the sound, and everything the page shows.
// screen: checking | unavailable | locked | setup | room | report
export function createInterviewCall() {
  let state = START
  let socket = null
  let interviewId = null
  let tries = 0
  let retryTimer = null
  let ctx = null
  let stream = null
  let speaker = null
  let micLevel = 0
  let code = readCode()
  let boxes = { boxes: [], arrows: [] }
  let takePicture = null // set by the drawing board
  let unspoken = '' // text whose sound has not come yet
  let saying = { id: null, mode: 'interview' }
  let cardId = 0
  let timers = {}
  let disposed = false
  let opening = null // what starts the interview, until the page is ready for it
  let begun = false // it is ready
  const listeners = new Set()

  function set(patch) {
    state = { ...state, ...patch }
    listeners.forEach((listener) => listener())
  }
  const send = (message) => socket?.readyState === WebSocket.OPEN && socket.send(JSON.stringify(message))
  const clockNow = () => state.clock.ms + (state.clock.running ? Date.now() - state.clock.at : 0)
  const inRoom = () => state.screen === 'room'

  /* ── The connection ── */

  function connect() {
    clearTimeout(retryTimer)
    const ws = new WebSocket(URL)
    socket = ws
    ws.onmessage = ({ data }) => {
      if (ws !== socket) return
      // A server without this feature takes the address for a room and sends binary data.
      const message = typeof data === 'string' ? JSON.parse(data) : { type: 'status', state: 'unavailable' }
      receive(message)
    }
    ws.onclose = () => {
      if (ws !== socket || disposed) return
      socket = null
      if (ending) settleReview(null, null)
      else if (inRoom()) lost()
      else if (state.screen === 'report') settleReview(null, null)
      else if (state.screen === 'checking') set({ screen: 'unavailable' })
      else if (state.busy) {
        timers.unlocked = null
        releaseAudio()
        set({ busy: false, problem: 'The interviewer cannot be reached right now. Check your connection, then try again.' })
      }
      // Before an interview, a new connection is made when it is needed.
    }
  }

  function lost() {
    speaker?.stop()
    unspoken = ''
    set({ state: 'offline', drawing: false, clock: { ms: clockNow(), running: false, at: 0 } })
    if (tries >= BACK_AFTER_MS.length) finish('The connection was lost and did not come back.')
    else retryTimer = setTimeout(connect, BACK_AFTER_MS[tries++])
  }

  function receive(message) {
    switch (message.type) {
      case 'status':
        if (message.state !== 'ready') {
          if (inRoom()) finish('The interviewer is not available any more.')
          else set({ screen: 'unavailable', busy: false })
          socket = null
        } else if (inRoom() && opening) send({ type: 'unlock', code }) // lost before it began
        else if (inRoom()) send({ type: 'back', id: interviewId })
        else if (code) send({ type: 'unlock', code })
        else set({ screen: 'locked', busy: false })
        break
      case 'unlocked':
        keepCode(code)
        if (['checking', 'locked'].includes(state.screen)) set({ screen: 'setup', problem: '' })
        set({ busy: false })
        if (inRoom() && opening) {
          tries = 0
          set({ state: 'connecting' })
          if (begun) sendOpening()
        }
        timers.unlocked?.()
        break
      case 'error':
        if (message.reason === 'code') {
          code = ''
          keepCode('')
        }
        releaseAudio()
        set({ screen: ['code', 'wait'].includes(message.reason) ? 'locked' : 'setup', problem: message.message, busy: false })
        break
      case 'started':
        interviewId = message.id
        if (tries) resend()
        tries = 0
        break
      case 'gone': finish('The interview could not be picked up again after the connection was lost.'); break
      case 'state':
        if (message.mode !== state.mode) enter(message.mode)
        set({ state: message.state, quiet: false, notice: message.state === 'listening' ? state.notice : '' })
        break
      case 'step': set({ step: message.step }); break
      case 'quiet': set({ quiet: true }); break
      case 'clock': set({ clock: { ms: message.ms, running: message.running, at: Date.now() } }); break
      case 'partial': put(message.mode, message.id, (turn) => ({ who: 'you', live: true, text: turn.text + message.text })); break
      case 'text':
        saying = { id: message.id, mode: message.mode }
        unspoken += message.text
        break
      case 'audio':
        speaker?.say(unspoken, message.audio)
        unspoken = ''
        break
      case 'turn':
        unspoken = ''
        put(message.mode, message.id, () => ({ who: message.who, text: message.text, at: message.at, live: false }))
        break
      case 'turns': set({ turns: { ...state.turns, interview: message.turns }, observed: message.observed }); break
      case 'hush':
        unspoken = ''
        speaker?.stop()
        break
      case 'card': addCard(message); break
      case 'comments':
        set({ comments: [...state.comments, ...message.comments.map((c) => ({ ...c, label: boxes.boxes.find((b) => b.id === c.box)?.label ?? '' }))].slice(-MAX_COMMENTS) })
        break
      case 'observed': set({ observed: [...state.observed.filter((o) => o.id !== message.note.id), message.note] }); break
      case 'drawing': set({ drawing: message.on }); break
      case 'notice': set({ notice: message.text }); break
      case 'ended': finish(message.message, true); break
      case 'review': settleReview(message.review, message.pictures); break
    }
  }

  function sendOpening() {
    if (opening) send(opening)
    opening = null
  }

  // After a lost connection the server may have missed the last things typed.
  function resend() {
    send({ type: 'pad', text: state.pad })
    send({ type: 'notes', text: state.notes })
    send({ type: 'drawing', drawing: boxes })
    send({ type: 'away', on: document.hidden })
  }

  /* ── What was said and drawn ── */

  function put(where, id, change) {
    const list = state.turns[where]
    const at = list.findIndex((turn) => turn.id === id)
    const old = list[at] ?? { id, text: '', at: clockNow() }
    const next = { ...old, ...change(old) }
    set({ turns: { ...state.turns, [where]: at < 0 ? [...list, next] : list.with(at, next) } })
  }

  // The story and the design are one picture that grows. Any other picture is a new one.
  function addCard({ mode, draft, after, card }) {
    const grows = mode === 'interview' && card.kind === 'diagram' && (card.layout === 'story' || state.round.id === 'design')
    const earlier = state.cards.findIndex((c) => c.draft === draft || (grows && c.mode === mode && c.card.layout === card.layout))
    const next = { id: earlier < 0 ? ++cardId : state.cards[earlier].id, mode, draft, after, card }
    set({ cards: [...state.cards.filter((_, i) => i !== earlier), next] })
  }

  function enter(mode) {
    if (mode === 'help') {
      set({ mode, turns: { ...state.turns, help: [] }, pauses: [...state.pauses, { at: clockNow(), talk: [] }] })
    } else set({ mode, pauses: withTalk() })
  }
  const withTalk = () => (state.mode === 'help' ? state.pauses.with(-1, { ...state.pauses.at(-1), talk: state.turns.help.filter((t) => t.text) }) : state.pauses)

  /* ── Sound ── */

  function releaseAudio() {
    speaker?.stop()
    stream?.getTracks().forEach((track) => track.stop())
    ctx?.close()
    speaker = stream = ctx = null
    micLevel = 0
  }

  async function openAudio() {
    const audio = new AudioContext()
    ctx = audio
    audio.resume()
    const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    if (ctx !== audio) { // left while the browser was asking
      mic.getTracks().forEach((track) => track.stop())
      return false
    }
    stream = mic
    await audio.audioWorklet.addModule(micWorkletUrl)
    if (ctx !== audio) return false
    mic.getAudioTracks()[0].onended = () => set({ notice: 'The microphone was disconnected. Connect it, then end this interview and start again.' })
    speaker = createSpeaker(audio, {
      onText: (text) => put(saying.mode, saying.id, (turn) => ({ who: saying.mode === 'help' ? 'helper' : 'interviewer', text: turn.text + text })),
      onIdle: () => {},
    })
    const worklet = new AudioWorkletNode(audio, 'mic', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' })
    worklet.port.onmessage = ({ data }) => {
      micLevel = data.level
      if (inRoom() && !state.muted && state.state !== 'resting' && socket?.readyState === WebSocket.OPEN) socket.send(data.pcm)
    }
    audio.createMediaStreamSource(mic).connect(worklet)
    return true
  }

  /* ── The end ── */

  let ending = false
  async function finish(message = '', reviewing = false) {
    if (!inRoom() || ending) return
    ending = true
    clearTimeout(retryTimer)
    releaseAudio()
    const turns = state.turns.interview.filter((t) => t.text)
    const ms = clockNow()
    const said = turns.some((t) => t.who === 'you')
    const report = {
      round: { id: state.round.id, label: state.round.label, pad: state.round.pad },
      question: state.question.text,
      questionTitle: state.question.id ? state.question.title : '',
      startedAt: state.startedAt,
      ms,
      message,
      turns: turns.map(({ id, who, text, at }) => ({ id, who, text, at })),
      pauses: withTalk(),
      observed: state.observed,
      comments: state.comments,
      cards: state.cards,
      pad: state.pad.trim() === (state.question.starter ?? '').trim() ? '' : state.pad,
      notes: state.notes.trim() === (state.round.notes ?? '').trim() ? '' : state.notes,
      picture: null,
      review: null,
      pictures: null,
      waiting: reviewing && said,
    }
    if (!turns.length) {
      ending = false
      set({ ...EMPTY, screen: 'setup', problem: message })
      return
    }
    // The board is still on the page until the report takes its place.
    if (takePicture) report.picture = await takePicture().catch(() => null)
    ending = false
    if (disposed) {
      saveReport(report)
      return
    }
    set({ ...EMPTY, screen: 'report', report })
    saveReport(state.report)
    if (early) settleReview(...early)
  }

  let early = null // a review that came before the report was ready
  function settleReview(review, pictures) {
    if (ending) early = [review, pictures]
    if (state.screen !== 'report') return
    early = null
    if (!state.report.waiting) return
    set({ report: { ...state.report, review, pictures, waiting: false } })
    saveReport(state.report)
  }

  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getState: () => state,
    clockNow,
    level: () => Math.min(1, Math.max(state.state === 'speaking' && speaker ? speaker.level() * 4 : 0, state.muted ? 0 : micLevel * 3)),
    hearing: () => (state.muted ? 0 : Math.min(1, micLevel * 6)),

    open() {
      disposed = false
      if (!socket) connect()
    },
    unlock(given) {
      code = given.trim()
      set({ busy: true, problem: '' })
      if (socket?.readyState === WebSocket.OPEN) send({ type: 'unlock', code })
      else connect() // it sends the code once it is open
    },
    async start({ round, question, settings }) {
      if (state.busy || disposed) return // or the page was left
      set({ busy: true, problem: '' })
      try {
        if (!await openAudio()) return
      } catch (error) {
        releaseAudio()
        set({
          busy: false,
          problem: error?.name === 'NotAllowedError'
            ? 'The microphone is blocked. Allow it with the icon beside the address, then press Start again.'
            : 'No microphone could be opened. Connect one, or close the app that is using it, then press Start again.',
        })
        return
      }
      const go = () => {
        timers.unlocked = null
        early = null
        interviewId = null
        tries = 0
        boxes = { boxes: [], arrows: [] }
        set({ ...EMPTY, screen: 'room', busy: false, round, question, pad: question.starter ?? '', notes: round.notes ?? '', startedAt: Date.now(), report: null })
        begun = false
        opening = {
          type: 'start', round: round.id, kind: kindOf(round, question), mode: settings.mode, question: question.text, starter: question.starter ?? '', guide: question.guide ?? '', notes: round.notes ?? '',
          voice: settings.voice, helperVoice: settings.helperVoice, patience: settings.patience, autoDraw: settings.autoDraw,
        }
      }
      if (socket?.readyState === WebSocket.OPEN) go()
      else { // it was closed after waiting a while
        timers.unlocked = go
        connect()
      }
    },
    begin() {
      begun = true
      if (state.state !== 'offline') sendOpening() // else once the connection is back
    },
    end() {
      if (state.state === 'offline') finish('You ended it while the connection was lost.')
      else send({ type: 'end' })
    },
    mute(muted) { set({ muted }) },
    press: (name) => send({ type: 'press', name }),
    pause() {
      flush('pad')
      send({ type: 'pause' })
    },
    resume: (again = false) => send({ type: 'resume', again }),
    reconnect() {
      set({ notice: '' })
      send({ type: 'reconnect' })
    },
    show(text = '') {
      flush('pad')
      send({ type: 'show', text })
    },
    away: (on) => send({ type: 'away', on }),
    setAutoDraw: (on) => send({ type: 'auto', on }),
    dismiss(text) {
      set({ comments: state.comments.filter((c) => c.text !== text) })
      send({ type: 'dismiss', text })
    },
    write(name, text) { // 'pad' or 'notes'
      set({ [name]: text, quiet: false })
      timers[name] ??= setTimeout(() => flush(name), TYPING_MS)
    },
    drew(next) {
      boxes = next
      if (state.quiet) set({ quiet: false })
      timers.drawing ??= setTimeout(() => {
        timers.drawing = null
        send({ type: 'drawing', drawing: boxes })
      }, 400)
    },
    onPicture(take) { takePicture = take },
    openReport: (report) => set({ screen: 'report', report: { ...report, waiting: false } }),
    leaveReport() {
      set({ screen: 'setup', report: null, problem: '' })
    },
    dispose() {
      if (inRoom()) { // leaving the page mid-way still leaves a report behind
        send({ type: 'end' })
        takePicture = null
        finish('You left before the end, so there is no written review.')
      }
      disposed = true
      clearTimeout(retryTimer)
      for (const timer of Object.values(timers)) clearTimeout(timer)
      timers = {}
      releaseAudio()
      const last = socket
      socket = null
      last?.close()
      state = START
    },
  }

  function flush(name) {
    clearTimeout(timers[name])
    timers[name] = null
    send({ type: name, text: state[name] })
  }
}
