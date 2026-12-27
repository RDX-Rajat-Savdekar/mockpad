import micWorkletUrl from './micWorklet.js?url&no-inline'
import { createSpeaker } from './speaker'
import { WS_SERVER } from '../../utils/server'

// Two interviewers that speak the same messages: voice/ on this computer, and server/voice/.
const LOCAL = { url: 'ws://127.0.0.1:4517', hosted: false }
const HOSTED = { url: `${WS_SERVER}/api/voice`, hosted: true }
// On the public site the hosted one goes first, because trying a local address
// makes the browser ask every visitor for access to their network.
const PROVIDERS = ['localhost', '127.0.0.1'].includes(window.location.hostname) ? [LOCAL, HOSTED] : [HOSTED, LOCAL]
const CONNECT_TIMEOUT_MS = 10_000
const ROOM_UPDATE_MS = 300
const IN_CALL = ['starting', 'live']
const IDLE = {
  phase: 'connecting', // connecting | offline | loading | ready | mic | starting | live | denied | no-mic | lost | error | ended
  message: '',
  hosted: false,
  needsCode: false,
  thinking: false,
  speaking: false,
  muted: false,
  captions: [], // { who: 'ai' | 'you', text, cut, id }
}

// One person's call with the interviewer on their own computer. Nothing here is shared:
// captions and audio stay out of the room's Yjs document.
export function createCall() {
  let state = IDLE
  let socket = null
  let ctx = null
  let stream = null
  let speaker = null
  let micLevel = 0
  let readRoom = null
  let roomTimer = null
  let accessCode = ''
  const listeners = new Set()

  function set(patch) {
    state = { ...state, ...patch }
    listeners.forEach((listener) => listener())
  }

  const inCall = () => IN_CALL.includes(state.phase)

  function send(message) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
  }

  function releaseAudio() {
    speaker?.stop()
    stream?.getTracks().forEach((track) => track.stop())
    ctx?.close()
    speaker = stream = ctx = null
    micLevel = 0
  }

  function leave(phase, message = '') {
    send({ type: 'end' })
    releaseAudio()
    set({ phase, message, thinking: false, muted: false })
  }

  function connect([provider, ...others] = PROVIDERS) {
    if (!provider) {
      set({ phase: 'offline', hosted: false })
      return
    }
    set({ phase: 'connecting', hosted: provider.hosted, needsCode: provider.hosted && !accessCode })
    let ws
    try {
      ws = new WebSocket(provider.url)
    } catch { // Safari refuses a local address from an https page
      connect(others)
      return
    }
    socket = ws
    const timeout = setTimeout(() => {
      if (ws.readyState === WebSocket.CONNECTING) ws.close()
    }, CONNECT_TIMEOUT_MS)
    ws.onmessage = ({ data }) => {
      if (ws !== socket) return
      // A sync server without voice answers with binary room data, or says it is unavailable.
      const message = typeof data === 'string' ? JSON.parse(data) : { state: 'unavailable' }
      if (message.state === 'unavailable') ws.close()
      else receive(message)
    }
    ws.onclose = () => {
      clearTimeout(timeout)
      if (ws !== socket) return
      socket = null
      if (inCall()) leave('lost')
      else if (state.phase === 'connecting') connect(others)
      else if (['loading', 'ready', 'mic'].includes(state.phase)) leave('offline')
    }
  }

  function receive(message) {
    if (message.type === 'status' && ['loading', 'ready'].includes(message.state)) {
      set({ phase: message.state })
      return
    }
    if (!inCall()) return
    if (message.type === 'status') set({ thinking: message.state === 'thinking' })
    if (message.type === 'heard') caption('you', message.text, message.id)
    if (message.type === 'say') {
      if (message.audio) set({ phase: 'live', speaking: true })
      speaker.say(message.text, message.audio)
    }
    if (message.type === 'interrupt' && speaker.stop() && state.captions.at(-1)?.who === 'ai') {
      set({ captions: state.captions.with(-1, { ...state.captions.at(-1), cut: true }) })
    }
    if (message.type === 'ended') leave('ended', message.message)
    if (message.type === 'error') {
      if (message.reason === 'code') accessCode = ''
      leave('error', message.message)
      set({ needsCode: state.hosted && !accessCode })
    }
  }

  function caption(who, text, id) {
    const last = state.captions.at(-1)
    const known = id ? state.captions.findIndex((c) => c.id === id) : -1
    let captions = [...state.captions, { who, text, id }]
    if (known >= 0) captions = state.captions.with(known, { who, text, id })
    else if (last?.who === who && !last.cut && !id) {
      captions = state.captions.with(-1, { who, text: last.text + (who === 'you' ? ' ' : '') + text })
    }
    set({ captions })
  }

  async function start(code) {
    if (code) accessCode = code
    if (!socket) {
      connect()
      return
    }
    set({ phase: 'mic', captions: [], needsCode: false })
    const audio = new AudioContext()
    ctx = audio
    let mic
    try {
      mic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      })
      await audio.audioWorklet.addModule(micWorkletUrl)
    } catch (err) {
      mic?.getTracks().forEach((track) => track.stop())
      if (ctx === audio) leave(err.name === 'NotAllowedError' ? 'denied' : 'no-mic')
      return
    }
    if (ctx !== audio) { // left while the browser was asking
      mic.getTracks().forEach((track) => track.stop())
      return
    }
    stream = mic
    stream.getAudioTracks()[0].onended = () => leave('no-mic')
    speaker = createSpeaker(audio, {
      onText: (text) => caption('ai', text),
      onIdle: () => set({ speaking: false }),
    })
    const worklet = new AudioWorkletNode(audio, 'mic', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' })
    worklet.port.onmessage = ({ data }) => {
      if (ctx !== audio) return
      micLevel = data.level
      if (socket?.readyState === WebSocket.OPEN) socket.send(data.pcm)
    }
    audio.createMediaStreamSource(mic).connect(worklet)
    set({ phase: 'starting' })
    send({ type: 'start', room: readRoom(), ...(state.hosted && { code: accessCode }) })
  }

  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getState: () => state,
    level: () => (state.speaking ? speaker.level() : micLevel),
    start,
    connect: () => connect(),
    connectLocal: () => connect([LOCAL]),
    end: () => leave('ended'),
    ask: (event) => send({ type: event }),
    active: () => inCall() && send({ type: 'active' }),
    mute(muted) {
      stream.getAudioTracks()[0].enabled = !muted
      send({ type: 'mute', on: muted })
      set({ muted })
    },
    updateRoom(read) {
      readRoom = read
      if (roomTimer || !inCall()) return
      roomTimer = setTimeout(() => {
        roomTimer = null
        if (inCall()) send({ type: 'room', room: readRoom() })
      }, ROOM_UPDATE_MS)
    },
    dispose() {
      const ws = socket
      socket = null
      ws?.close()
      clearTimeout(roomTimer)
      roomTimer = null
      releaseAudio()
      state = IDLE
    },
  }
}
